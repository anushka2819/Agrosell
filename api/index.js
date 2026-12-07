const express=require('express');
const app=express();
const path=require('path');
const os=require('os');
const cors=require('cors');
const bodyParser=require('body-parser');
const mongoose=require('mongoose');
const dotenv=require('dotenv');
dotenv.config();

const {GoogleGenAI} = require('@google/genai');
const {rateLimit} = require('express-rate-limit');
const User=require('./models/User.js');
const Place=require('./models/Place.js');
const Booking=require('./models/Booking.js');
const {createBookingHandlers} = require('./bookingHandlers');
const {
  generateChatReply,
  getInstantReply,
  generateOllamaReply,
  warmOllamaModel,
  getChatProviderFailure,
  getOllamaProviderFailure,
  getOllamaStatus,
  validateMessages,
} = require('./chatbot');
const jwt=require('jsonwebtoken');
const CookieParser=require('cookie-parser');
const multer=require('multer');
const  mime=require('mime-types');
const fs = require('fs');
const bcrypt = require('bcrypt');
const stripe = process.env.STRIPE_SECRET_KEY
  ? require('stripe')(process.env.STRIPE_SECRET_KEY)
  : null;


const {S3Client, PutObjectCommand} = require('@aws-sdk/client-s3');

const clientDistPath = path.join(__dirname, '../client/dist');
const mongoUrl = process.env.MONGO_URL;
const jwtSecret = process.env.JWT_SECRET;
const configuredFrontendUrl = process.env.FRONTEND_URL || 'http://localhost:8000';
const frontendUrl = /^[a-z][a-z\d+.-]*:\/\//i.test(configuredFrontendUrl)
  ? configuredFrontendUrl
  : `https://${configuredFrontendUrl}`;
const frontendOrigin = new URL(frontendUrl).origin;
const frontendPort = new URL(frontendOrigin).port;
const geminiApiKey = process.env.GEMINI_API_KEY;
const aiProvider = (process.env.AI_PROVIDER || (geminiApiKey ? 'gemini' : 'ollama')).toLowerCase();
const geminiModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const ollamaBaseUrl = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
const ollamaModel = process.env.OLLAMA_MODEL || 'qwen3:1.7b';
const geminiClient = aiProvider === 'gemini' && geminiApiKey
  ? new GoogleGenAI({apiKey: geminiApiKey})
  : null;
const cookieOptions = process.env.NODE_ENV === 'production'
  ? { httpOnly: true, secure: true, sameSite: 'none' }
  : { httpOnly: true, sameSite: 'lax' };

app.set('trust proxy', process.env.NODE_ENV === 'production' ? 1 : false);

function isAllowedDevelopmentOrigin(origin) {
  if (process.env.NODE_ENV === 'production') return false;

  let candidate;
  try {
    candidate = new URL(origin);
  } catch {
    return false;
  }

  if (candidate.protocol !== 'http:' || candidate.port !== frontendPort) return false;

  const hostname = candidate.hostname;
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') return true;

  return Object.values(os.networkInterfaces()).some((interfaces) =>
    interfaces?.some((address) => address.address === hostname),
  );
}

app.use(cors({
  credentials: true,
  origin(origin, callback) {
    if (!origin) return callback(null, false);

    const allowed = origin === frontendOrigin || isAllowedDevelopmentOrigin(origin);
    callback(null, allowed);
  },
}));

let ollamaWarmed = false;
let ollamaWarmupPromise = null;

function startOllamaWarmup() {
  if (aiProvider !== 'ollama' || ollamaWarmed || ollamaWarmupPromise) return;

  ollamaWarmupPromise = warmOllamaModel(ollamaBaseUrl, ollamaModel)
    .then(() => {
      ollamaWarmed = true;
      console.log(`Ollama model ${ollamaModel} is warm and ready.`);
    })
    .catch((error) => {
      ollamaWarmed = false;
      console.warn('Ollama model warm-up failed:', error.message);
    })
    .finally(() => {
      ollamaWarmupPromise = null;
    });
}

// app.use(cors());

app.use(express.json());
app.use(CookieParser());
app.use('/uploads', express.static(__dirname+'/uploads'));
app.use(bodyParser.urlencoded({extended:true}));

mongoose.set('strictQuery', false);

function getUserDataFromReq(req) {
  return new Promise((resolve, reject) => {
    const token = req.cookies?.token;
    if (!token) {
      const error = new Error('Not authenticated');
      error.name = 'AuthenticationError';
      reject(error);
      return;
    }

    jwt.verify(token, jwtSecret, {}, (err, userData) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(userData);
    });
  });
}

function isAuthenticationError(error) {
  return ['AuthenticationError', 'JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError']
    .includes(error?.name);
}

const productCategories = ['fruits','vegetables','grains-flour','pulses','spices','dairy','seeds-nuts','other'];

function parseProductPayload(body) {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const address = typeof body?.address === 'string' ? body.address.trim() : '';
  const description = typeof body?.description === 'string' ? body.description.trim() : '';
  const category = body?.category;
  const quantityAvailable = Number(body?.quantityAvailable);
  const price = Number(body?.price);
  const photos = Array.isArray(body?.addedPhotos) ? body.addedPhotos : [];

  if (!title || title.length > 100) {
    return {error: 'Enter a product name no longer than 100 characters.'};
  }
  if (!address || address.length > 200) {
    return {error: 'Enter a location no longer than 200 characters.'};
  }
  if (!productCategories.includes(category)) {
    return {error: 'Choose a valid product type.'};
  }
  if (!description || description.length > 1000) {
    return {error: 'Enter a product description no longer than 1000 characters.'};
  }
  if (!Number.isFinite(quantityAvailable) || quantityAvailable <= 0) {
    return {error: 'Available quantity must be greater than zero.'};
  }
  if (!Number.isFinite(price) || price <= 0) {
    return {error: 'Price per kg must be greater than zero.'};
  }
  if (photos.length > 10 || photos.some((photo) => (
    typeof photo !== 'string' || !/^[\w.-]+$/.test(photo)
  ))) {
    return {error: 'Upload up to 10 product photos from your device.'};
  }

  return {
    product: {
      title,
      address,
      category,
      photos,
      description,
      quantityAvailable,
      unit: 'kg',
      price,
    },
  };
}

function requireRole(role) {
  return async (req, res, next) => {
    try {
      const userData = await getUserDataFromReq(req);
      const user = await User.findById(userData.id).select('role');
      if (!user) {
        return res.status(401).json({error: 'Not authenticated'});
      }
      if (user.role !== role) {
        return res.status(403).json({error: 'You do not have permission to perform this action.'});
      }

      req.userData = userData;
      return next();
    } catch (error) {
      if (isAuthenticationError(error)) {
        return res.status(401).json({error: 'Not authenticated'});
      }
      console.error(`Failed to verify ${role} permission:`, error.name || 'unknown error');
      return res.status(500).json({error: 'Could not verify account permissions.'});
    }
  };
}
app.get('/test',(req,res)=>{
    res.send('Hello World');
})

const chatRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {error: 'Too many chat messages. Please try again in a minute.'},
});

app.post('/chat', chatRateLimit, async (req, res) => {
  let messages;
  try {
    messages = validateMessages(req.body?.messages);
  } catch (error) {
    return res.status(400).json({error: error.message});
  }

  const instantReply = getInstantReply(messages);
  if (instantReply) {
    return res.json({reply: instantReply});
  }

  if (aiProvider === 'gemini' && !geminiClient) {
    return res.status(503).json({error: 'AI chat is not configured. Set GEMINI_API_KEY on the API service.'});
  }

  if (aiProvider === 'ollama' && !ollamaWarmed) {
    startOllamaWarmup();
    return res.status(503).json({error: 'Local model is warming up. Please wait a moment and try again.'});
  }

  try {
    const reply = aiProvider === 'gemini'
      ? await generateChatReply(messages, geminiClient, geminiModel)
      : await generateOllamaReply(messages, ollamaBaseUrl, ollamaModel);
    return res.json({reply});
  } catch (error) {
    const providerStatus = Number(error?.status);
    console.error(`${aiProvider} chat request failed:`, providerStatus || error?.code || error?.name || 'unknown error');
    const failure = aiProvider === 'gemini'
      ? getChatProviderFailure(error)
      : getOllamaProviderFailure(error, ollamaModel);
    return res.status(failure.status).json({error: failure.message});
  }
});

app.get('/chat/status', async (req, res) => {
  if (aiProvider === 'gemini') {
    const keyPresent = Boolean(geminiClient);
    return res.json({provider: 'gemini', ready: keyPresent, keyPresent});
  }

  const status = await getOllamaStatus(ollamaBaseUrl, ollamaModel);
  if (!status.ready) {
    return res.json({provider: 'ollama', model: ollamaModel, ...status});
  }

  if (!ollamaWarmed) {
    startOllamaWarmup();
    return res.json({provider: 'ollama', model: ollamaModel, ready: false, reason: 'warming_up'});
  }

  return res.json({provider: 'ollama', model: ollamaModel, ...status});
});

app.post('/register', async (req,res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body?.password;
  const role = req.body?.role;

  if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof password !== 'string' || !password.trim()) {
    return res.status(400).json({error: 'Enter your name, a valid email address, and a password.'});
  }
  if (!['farmer', 'vendor', 'delivery'].includes(role)) {
    return res.status(400).json({error: 'Choose a valid account role.'});
  }

  try {
    const existingUser = await User.findOne({email});
    if (existingUser) {
      return res.status(409).json({error: 'An account with this email already exists. Please log in.'});
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({name, email, password: hashedPassword, role});
    return res.status(201).json({id: user._id, name: user.name, email: user.email, role: user.role});
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({error: 'An account with this email already exists. Please log in.'});
    }
    console.error('Failed to register user:', error.name || 'unknown error');
    return res.status(500).json({error: 'Registration could not be completed. Please try again.'});
  }
})

app.post('/login', async (req,res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = req.body?.password;
    if (!email || typeof password !== 'string' || !password) {
      return res.status(400).json({error: 'Enter your email and password.'});
    }

    try {
      const emailPattern = new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
      const userDoc = await User.findOne({email: emailPattern});
      if (!userDoc) {
        return res.status(401).json({error: 'Invalid email or password'});
      }

      const passOk = userDoc.password.startsWith('$2')
        ? await bcrypt.compare(password, userDoc.password)
        : password === userDoc.password;
      if (!passOk) {
        return res.status(401).json({error: 'Invalid email or password'});
      }

      const token = jwt.sign({
        email:userDoc.email,
        id:userDoc._id,
        name:userDoc.name
      }, jwtSecret);
      const user = userDoc.toObject();
      delete user.password;
      return res.cookie('token', token, cookieOptions).json(user);
    } catch (error) {
      console.error('Failed to log in user:', error.name || 'unknown error');
      return res.status(500).json({error: 'Login could not be completed. Please try again.'});
    }
  });
  

  app.get('/profile',async (req,res)=>{
    const {token}=req.cookies;
    if (!token) {
      return res.sendStatus(204);
    }

    try {
      const userData = jwt.verify(token, jwtSecret);
      const user = await User.findById(userData.id).select('-password');
      if (!user) {
        return res.status(401).json({error: 'Not authenticated'});
      }
      return res.json(user);
    } catch (error) {
      if (['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError'].includes(error.name)) {
        return res.status(401).json({error: 'Not authenticated'});
      }
      console.error('Failed to load profile:', error.name || 'unknown error');
      return res.status(500).json({error: 'Failed to load profile'});
    }
  });


  app.post('/logout',(req,res)=>{
    res.cookie('token', '', {...cookieOptions, maxAge: 0}).json(true);
  })

  const uploadDirectory = path.join(__dirname, 'uploads');
  fs.mkdirSync(uploadDirectory, {recursive: true});
  const photosMiddleware = multer({
    dest: uploadDirectory,
    limits: {fileSize: 5 * 1024 * 1024, files: 10},
    fileFilter(req, file, callback) {
      if (!file.mimetype.startsWith('image/')) {
        return callback(new Error('Only image files can be uploaded.'));
      }
      return callback(null, true);
    },
  });

  app.post('/upload', requireRole('farmer'), photosMiddleware.array('photos', 10), (req,res) => {
    const uploadedFiles = req.files.map((file) => {
      const extension = mime.extension(file.mimetype);
      if (!extension) {
        fs.unlinkSync(file.path);
        throw new Error('Unsupported image file type.');
      }
      const filename = `${path.basename(file.path)}.${extension}`;
      fs.renameSync(file.path, path.join(uploadDirectory, filename));
      return filename;
    });
    return res.json(uploadedFiles);
  });

  app.post('/places', requireRole('farmer'), async (req,res) => {
    const {product, error} = parseProductPayload(req.body);
    if (error) return res.status(400).json({error});

    try {
      const placeDoc = await Place.create({...product, owner:req.userData.id});
      return res.status(201).json(placeDoc);
    } catch (requestError) {
      console.error('Failed to create product listing:', requestError.name || 'unknown error');
      return res.status(500).json({error: 'Product listing could not be created.'});
    }
  });

  app.get('/user-places', requireRole('farmer'), async (req,res) => {
    try {
      return res.json(await Place.find({owner:req.userData.id}));
    } catch (requestError) {
      console.error('Failed to load farmer listings:', requestError.name || 'unknown error');
      return res.status(500).json({error: 'Product listings could not be loaded.'});
    }
  });

app.get('/places/:id', async (req,res) => {
  const {id} = req.params;
  res.json(await Place.findById(id));
});

app.put('/places', requireRole('farmer'), async (req,res) => {
  const {product, error} = parseProductPayload(req.body);
  if (error) return res.status(400).json({error});

  try {
    const placeDoc = await Place.findById(req.body.id);
    if (!placeDoc) return res.status(404).json({error: 'Product listing not found.'});
    if (placeDoc.owner.toString() !== req.userData.id) {
      return res.status(403).json({error: 'You can only edit your own product listings.'});
    }

    placeDoc.set(product);
    await placeDoc.save();
    return res.json(placeDoc);
  } catch (requestError) {
    console.error('Failed to update product listing:', requestError.name || 'unknown error');
    return res.status(500).json({error: 'Product listing could not be updated.'});
  }
});

app.get('/places', async (req,res) => {
  res.json( await Place.find() );
});

const bookingHandlers = createBookingHandlers({
  Booking,
  Place,
  getUserDataFromReq,
  isAuthenticationError,
});
app.post('/bookings', requireRole('vendor'), bookingHandlers.createBooking);
app.get('/bookings', requireRole('vendor'), bookingHandlers.listBookings);
app.get('/seller-bookings', requireRole('farmer'), bookingHandlers.listSellerBookings);
app.patch('/bookings/:id/status', requireRole('farmer'), bookingHandlers.updateBookingStatus);
app.get('/delivery-orders', requireRole('delivery'), bookingHandlers.listDeliveryOrders);
app.patch('/delivery-orders/:id/accept', requireRole('delivery'), bookingHandlers.claimDeliveryOrder);
app.patch('/delivery-orders/:id/complete', requireRole('delivery'), bookingHandlers.completeDeliveryOrder);

app.post('/payment', async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: 'Payment service is not configured' });
  }

  let status, error;
  const { token, amount } = req.body;
  const a=100;

  try {
    const source = await stripe.sources.create({
      type: 'card',
      token: token.id,
    });

    const paymentIntent = await stripe.paymentIntents.create({
      amount: amount * 100,
      currency: 'inr',
      source: source.id,
    });         

    console.log('Payment successful');
    status = 'success';
  } catch (error) {
    console.log(error);   
    status = 'Failure';   
  }

  res.json({ error, status });
});

app.use(express.static(clientDistPath));
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next();
  }

  res.sendFile(path.join(clientDistPath, 'index.html'), (error) => {
    if (error) next(error);
  });
});

async function startServer() {
  if (!mongoUrl) {
    console.error('MONGO_URL must be configured.');
    process.exitCode = 1;
    return;
  }
  if (!jwtSecret) {
    console.error('JWT_SECRET must be configured.');
    process.exitCode = 1;
    return;
  }

  try {
    await mongoose.connect(mongoUrl);
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error.name, error.code || 'connection failure');
    process.exitCode = 1;
    return;
  }

  try {
    await User.init();
    const indexes = await User.collection.indexes();
    const obsoleteNameIndexes = indexes.filter((index) =>
      index.unique && Object.keys(index.key).length === 1 && index.key.name === 1
    );
    for (const index of obsoleteNameIndexes) {
      await User.collection.dropIndex(index.name);
    }
  } catch (error) {
    console.error('Failed to prepare user indexes:', error.name, error.code || '');
    process.exitCode = 1;
    await mongoose.disconnect();
    return;
  }

  console.log('MongoDB Connected');
  const port = process.env.PORT || 5000;
  app.listen(port,()=>{
    console.log(`Server is running on port ${port}`);
    startOllamaWarmup();
  });
}

startServer();