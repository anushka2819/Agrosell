const MAX_MESSAGES = 12;
const MAX_MESSAGE_LENGTH = 2000;

const SYSTEM_INSTRUCTION = [
  'You are Agrogen, a friendly general and farming assistant.',
  "Answer in the user's language and give as much detail as the question needs.",
  'Be concise but complete: use 1–3 sentences for simple questions and usually 3–6 clear points (about 100–180 words) for practical questions. Avoid repetition and generic checklists.',
  'For plant-health troubleshooting, do not give only a list of possible causes: rank up to three, explain which observations distinguish them, then give safe next steps. Do not claim a diagnosis from limited details.',
  'Mention crop stage, soil, weather, and location when relevant. State uncertainty and ask one focused follow-up if essential details are missing.',
  'Do not invent local facts or prescribe a pesticide/fertilizer product or amount without a sound basis. Follow product labels and consult a local agricultural officer; never guess doses.',
];

function validateMessages(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_MESSAGES) {
    throw new Error(`Send between 1 and ${MAX_MESSAGES} messages.`);
  }

  const messages = value.map((message) => {
    if (!message || !['user', 'assistant'].includes(message.role)) {
      throw new Error('Each message must have a user or assistant role.');
    }

    if (typeof message.content !== 'string') {
      throw new Error('Each message must contain text.');
    }

    const content = message.content.trim();
    if (content.length === 0 || content.length > MAX_MESSAGE_LENGTH) {
      throw new Error(`Messages must contain 1 to ${MAX_MESSAGE_LENGTH} characters.`);
    }

    return {role: message.role, content};
  });

  if (messages[messages.length - 1].role !== 'user') {
    throw new Error('The latest message must be from the user.');
  }

  return messages;
}

function getInstantReply(messages) {
  const content = messages[messages.length - 1].content.trim();
  const normalized = content.toLowerCase().replace(/[\s.!?,]+$/u, '');

  if (/^(?:hi+|hlo+|hello+|hey+|hiya|good morning|good afternoon|good evening|namaste|namaskar|नमस्ते|नमस्कार)(?: there)?$/iu.test(normalized)) {
    return /namaste|namaskar|नमस्ते|नमस्कार/iu.test(normalized)
      ? 'Namaste! Kheti ya kisi bhi sawaal mein kaise madad karun?'
      : 'Hi! I can help with farming or general questions. What would you like to know?';
  }

  if (/^(?:how are you|how is it going|thanks|thank you|shukriya|धन्यवाद)$/iu.test(normalized)) {
    return /shukriya|धन्यवाद/iu.test(normalized)
      ? 'Aapka swagat hai! Aur kis cheez mein madad karun?'
      : /thanks|thank you/iu.test(normalized)
        ? "You're welcome! What else can I help with?"
        : "I'm doing well, thanks! What can I help you with?";
  }

  const asksWheatIrrigation = /(?:\bwheat\b|\bgeh(?:u|oo|un)\b|गेहूं|गेहूँ)/iu.test(content)
    && /(?:\birrigat\w*\b|\bwater(?:ing)?\b|\bsinchai\b|\bpani\b|सिंचाई|पानी)/iu.test(content)
    && /(?:\bwhen\b|\bkab\b|\bfirst\b|\bpehli\b|\btiming\b|कब|पहली)/iu.test(content);
  if (asksWheatIrrigation) {
    if (/\p{Script=Devanagari}/u.test(content)) {
      return 'गेहूँ की पहली सिंचाई आम तौर पर बुवाई के 20–25 दिन बाद, क्राउन-रूट इनिशिएशन (CRI) अवस्था में होती है। पहले मिट्टी की नमी देखें; बारिश के बाद सिंचाई टालें और खेत में पानी जमा न होने दें। आगे का समय मिट्टी, मौसम और बुवाई की तारीख पर निर्भर करता है—स्थानीय कृषि सलाह मानें।';
    }
    if (/\b(?:geh(?:u|oo|un)|sinchai|pani|pehli|buwai|kab)\b/iu.test(content)) {
      return 'Gehun ki pehli sinchai aam taur par buwai ke 20–25 din baad, crown-root initiation (CRI) stage par hoti hai. Pehle mitti ki nami dekhein; baarish ke baad sinchai taal sakte hain aur khet mein paani jama na hone dein. Aage ka timing mitti, mausam aur buwai ki tareekh par depend karta hai—local krishi salah follow karein.';
    }
    return 'The first wheat irrigation is generally at crown-root initiation (CRI), about 20–25 days after sowing. Check soil moisture first; delay after rain and avoid waterlogging. Later timing depends on soil, weather, and sowing date, so follow local agricultural advice.';
  }

  if (/(?:\bwhat is\b|\bdefine\b|\bmeaning\b|क्या है|मतलब)/iu.test(content)
    && /\bphotosynthesis\b|प्रकाश संश्लेषण/iu.test(content)) {
    return /\p{Script=Devanagari}/u.test(content)
      ? 'प्रकाश संश्लेषण वह प्रक्रिया है जिसमें पौधे क्लोरोफिल की मदद से सूर्य के प्रकाश की ऊर्जा लेकर पानी और हवा की कार्बन डाइऑक्साइड से शर्करा बनाते हैं। यह शर्करा पौधे की वृद्धि और ऊर्जा के काम आती है, और ऑक्सीजन बाहर निकलती है।'
      : 'Photosynthesis is how green plants make sugars for energy and growth: chlorophyll captures sunlight to help combine water from the roots with carbon dioxide from the air. Oxygen is released as a by-product.';
  }

  return null;
}

function buildGeminiRequest(messages, model) {
  const transcript = messages
    .map(({role, content}) => `${role === 'assistant' ? 'Assistant' : 'User'}: ${content}`)
    .join('\n\n');

  return {
    model,
    input: transcript,
    system_instruction: SYSTEM_INSTRUCTION.join(' '),
    generation_config: {max_output_tokens: 500},
    store: false,
  };
}

function getChatProviderFailure(error) {
  const status = Number(error?.status || error?.response?.status);

  if (error?.code === 'ETIMEDOUT') {
    return {status: 503, message: 'AI is taking too long to respond. Please try again.'};
  }
  if (status === 429) {
    return {status: 503, message: 'AI is temporarily busy. Please try again shortly.'};
  }
  if (status === 401 || status === 403) {
    return {status: 503, message: 'Gemini rejected this API key. Create a new key and update GEMINI_API_KEY.'};
  }
  if (status === 404) {
    return {status: 503, message: 'The configured Gemini model was not found. Check GEMINI_MODEL.'};
  }

  return {status: 502, message: 'AI could not respond right now. Please try again.'};
}

function getOllamaProviderFailure(error, model) {
  const status = Number(error?.status);
  const causeCode = error?.cause?.code || error?.code;

  if (error?.code === 'ETIMEDOUT' || error?.name === 'AbortError') {
    return {status: 503, message: 'The local AI model is taking too long to respond. Please try again.'};
  }
  if (status === 404) {
    return {status: 503, message: `Local model ${model} is not installed. Run "ollama pull ${model}" and try again.`};
  }
  if (causeCode === 'ECONNREFUSED' || error instanceof TypeError) {
    return {status: 503, message: 'Ollama is not running. Start the Ollama app and try again.'};
  }

  return {status: 502, message: 'The local AI model could not respond. Please try again.'};
}

async function getOllamaStatus(baseUrl, model, fetchImpl = fetch) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2000);

  try {
    const response = await fetchImpl(`${baseUrl.replace(/\/+$/, '')}/api/tags`, {
      signal: controller.signal,
    });
    if (!response.ok) {
      return {ready: false, reason: 'unavailable'};
    }

    const data = await response.json();
    const ready = Array.isArray(data.models)
      && data.models.some((installedModel) => installedModel.name === model);
    return {ready, reason: ready ? null : 'model_missing'};
  } catch (error) {
    if (error instanceof TypeError || error.name === 'AbortError' || error.name === 'TimeoutError') {
      return {ready: false, reason: 'unavailable'};
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function warmOllamaModel(baseUrl, model, fetchImpl = fetch) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetchImpl(`${baseUrl.replace(/\/+$/, '')}/api/chat`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        model,
        messages: [
          {role: 'system', content: SYSTEM_INSTRUCTION.join(' ')},
          {role: 'user', content: 'Give one short tip for planting apple trees.'},
        ],
        stream: false,
        think: false,
        keep_alive: '30m',
        options: {num_ctx: 2048, num_predict: 32},
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const error = new Error('Ollama warm-up request failed.');
      error.status = response.status;
      throw error;
    }

    await response.json();
  } catch (error) {
    if (error.name === 'AbortError') {
      const timeoutError = new Error('Ollama warm-up timed out.');
      timeoutError.code = 'ETIMEDOUT';
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function generateOllamaReply(messages, baseUrl, model, fetchImpl = fetch) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90000);

  try {
    const response = await fetchImpl(`${baseUrl.replace(/\/+$/, '')}/api/chat`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        model,
        messages: [
          {role: 'system', content: SYSTEM_INSTRUCTION.join(' ')},
          ...messages,
        ],
        stream: false,
        think: false,
        keep_alive: '30m',
        options: {num_ctx: 4096, num_predict: 512},
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const error = new Error('Ollama chat request failed.');
      error.status = response.status;
      throw error;
    }

    const data = await response.json();
    const reply = data.message?.content?.trim();
    if (!reply) {
      throw new Error('Ollama returned an empty response.');
    }

    return reply;
  } catch (error) {
    if (error.name === 'AbortError') {
      const timeoutError = new Error('Ollama request timed out.');
      timeoutError.code = 'ETIMEDOUT';
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function generateChatReply(messages, client, model) {
  let timeout;
  const timeoutError = new Promise((_, reject) => {
    timeout = setTimeout(() => {
      const error = new Error('Gemini request timed out');
      error.code = 'ETIMEDOUT';
      reject(error);
    }, 25000);
  });

  let response;
  try {
    const request = buildGeminiRequest(messages, model);
    if (client.models?.generateContent) {
      response = await Promise.race([
        client.models.generateContent({
          model,
          contents: request.input,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION.join(' '),
            maxOutputTokens: 500,
          },
        }),
        timeoutError,
      ]);
    } else if (client.interactions?.create) {
      response = await Promise.race([
        client.interactions.create(request),
        timeoutError,
      ]);
    } else {
      throw new Error('Gemini client does not support chat generation.');
    }
  } finally {
    clearTimeout(timeout);
  }

  const reply = (response.text || response.output_text || '').trim();

  if (!reply) {
    throw new Error('Gemini returned an empty response.');
  }

  return reply;
}

module.exports = {
  buildGeminiRequest,
  generateChatReply,
  getInstantReply,
  generateOllamaReply,
  warmOllamaModel,
  getChatProviderFailure,
  getOllamaProviderFailure,
  getOllamaStatus,
  validateMessages,
};
