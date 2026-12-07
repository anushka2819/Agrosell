const assert = require('node:assert/strict');
const test = require('node:test');
const {createBookingHandlers} = require('./bookingHandlers');

function createResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function populateQuery(value) {
  return {
    populate() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
}

function isAuthenticationError(error) {
  return error.name === 'AuthenticationError';
}

test('places a quantity order, computes the price from the listing, and reserves stock', async () => {
  const place = {_id: 'place-1', owner: 'seller-1', price: 80, quantityAvailable: 10};
  const expectedBooking = {_id: 'booking-1'};
  let stockFilter;
  let stockUpdate;
  let bookingData;
  const handlers = createBookingHandlers({
    Place: {
      findById: async () => place,
      findOneAndUpdate: async (filter, update) => {
        stockFilter = filter;
        stockUpdate = update;
        return place;
      },
    },
    Booking: {
      create: async (data) => {
        bookingData = data;
        return expectedBooking;
      },
    },
    getUserDataFromReq: async () => ({id: 'buyer-1'}),
    isAuthenticationError,
  });
  const response = createResponse();

  await handlers.createBooking({
    body: {place: 'place-1', quantity: 2.5, name: 'Test Buyer', phone: '1234567890', price: 1},
  }, response);

  assert.deepEqual(stockFilter, {_id: 'place-1', quantityAvailable: {$gte: 2.5}});
  assert.deepEqual(stockUpdate, {$inc: {quantityAvailable: -2.5}});
  assert.deepEqual(bookingData, {
    place: 'place-1',
    user: 'buyer-1',
    quantity: 2.5,
    name: 'Test Buyer',
    phone: '1234567890',
    price: 200,
    status: 'pending',
  });
  assert.equal(response.statusCode, 201);
  assert.equal(response.body, expectedBooking);
});

test('rejects invalid quantities and orders for a seller’s own product', async () => {
  const place = {_id: 'place-1', owner: 'buyer-1', price: 80, quantityAvailable: 10};
  let stockUpdateCalled = false;
  const handlers = createBookingHandlers({
    Place: {
      findById: async () => place,
      findOneAndUpdate: async () => {
        stockUpdateCalled = true;
      },
    },
    Booking: {create: async () => ({})},
    getUserDataFromReq: async () => ({id: 'buyer-1'}),
    isAuthenticationError,
  });

  const invalidQuantityResponse = createResponse();
  await handlers.createBooking({
    body: {place: 'place-1', quantity: 0, name: 'Buyer', phone: '1234567890'},
  }, invalidQuantityResponse);
  assert.equal(invalidQuantityResponse.statusCode, 400);

  const ownProductResponse = createResponse();
  await handlers.createBooking({
    body: {place: 'place-1', quantity: 1, name: 'Buyer', phone: '1234567890'},
  }, ownProductResponse);
  assert.equal(ownProductResponse.statusCode, 400);
  assert.equal(stockUpdateCalled, false);
});

test('requires authentication to create or list bookings', async () => {
  const authError = new Error('Not authenticated');
  authError.name = 'AuthenticationError';
  const handlers = createBookingHandlers({
    Place: {findById: async () => { throw new Error('Place lookup should not run'); }},
    Booking: {
      create: async () => { throw new Error('Booking creation should not run'); },
      find: () => { throw new Error('Booking lookup should not run'); },
    },
    getUserDataFromReq: async () => { throw authError; },
    isAuthenticationError,
  });

  const createBookingResponse = createResponse();
  await handlers.createBooking({body: {}}, createBookingResponse);
  assert.equal(createBookingResponse.statusCode, 401);
  assert.deepEqual(createBookingResponse.body, {error: 'Not authenticated'});

  const listResponse = createResponse();
  await handlers.listBookings({}, listResponse);
  assert.equal(listResponse.statusCode, 401);
  assert.deepEqual(listResponse.body, {error: 'Not authenticated'});
});

test('lists vendor bookings scoped to the authenticated buyer', async () => {
  const expectedBookings = [{_id: 'booking-1', place: {title: 'Fresh wheat'}}];
  let query;
  const handlers = createBookingHandlers({
    Place: {},
    Booking: {
      find: (filter) => {
        query = filter;
        return populateQuery(expectedBookings);
      },
    },
    getUserDataFromReq: async () => ({id: 'buyer-2'}),
    isAuthenticationError,
  });
  const response = createResponse();

  await handlers.listBookings({}, response);

  assert.deepEqual(query, {user: 'buyer-2'});
  assert.equal(response.body, expectedBookings);
});

test('lists seller orders for products owned by the authenticated farmer', async () => {
  const expectedBookings = [{_id: 'booking-2', place: {title: 'Wheat'}, user: {name: 'Buyer'}}];
  let placeQuery;
  let bookingQuery;
  const handlers = createBookingHandlers({
    Place: {
      find: (filter) => {
        placeQuery = filter;
        return {select: async () => [{_id: 'place-2'}]};
      },
    },
    Booking: {
      find: (filter) => {
        bookingQuery = filter;
        return populateQuery(expectedBookings);
      },
    },
    getUserDataFromReq: async () => ({id: 'farmer-2'}),
    isAuthenticationError,
  });
  const response = createResponse();

  await handlers.listSellerBookings({}, response);

  assert.deepEqual(placeQuery, {owner: 'farmer-2'});
  assert.deepEqual(bookingQuery, {place: {$in: ['place-2']}});
  assert.equal(response.body, expectedBookings);
});

test('restores reserved quantity when a farmer rejects a pending order', async () => {
  const booking = {
    _id: 'booking-3',
    status: 'pending',
    quantity: 2,
    place: {_id: 'place-3', owner: 'farmer-3', quantityAvailable: 8},
  };
  let restoredStock;
  let bookingUpdate;
  const handlers = createBookingHandlers({
    Place: {
      updateOne: async (filter, update) => {
        restoredStock = {filter, update};
        return {matchedCount: 1};
      },
    },
    Booking: {
      findById: () => populateQuery(booking),
      findOneAndUpdate: (filter, update) => {
        bookingUpdate = {filter, update};
        booking.status = update.$set.status;
        return populateQuery(booking);
      },
    },
    getUserDataFromReq: async () => ({id: 'farmer-3'}),
    isAuthenticationError,
  });
  const response = createResponse();

  await handlers.updateBookingStatus({params: {id: 'booking-3'}, body: {status: 'rejected'}}, response);

  assert.deepEqual(restoredStock, {
    filter: {_id: 'place-3'},
    update: {$inc: {quantityAvailable: 2}},
  });
  assert.deepEqual(bookingUpdate, {
    filter: {_id: 'booking-3', status: 'pending'},
    update: {$set: {status: 'rejected'}},
  });
  assert.equal(booking.status, 'rejected');
  assert.equal(response.body, booking);
});

test('accepts a pending order atomically without restoring reserved stock', async () => {
  const booking = {
    _id: 'booking-accepted',
    status: 'pending',
    place: {_id: 'place-accepted', owner: 'farmer-accepted', quantityAvailable: 8},
  };
  let bookingFilter;
  let stockChanged = false;
  const handlers = createBookingHandlers({
    Place: {
      updateOne: async () => {
        stockChanged = true;
      },
    },
    Booking: {
      findById: () => populateQuery(booking),
      findOneAndUpdate: (filter, update) => {
        bookingFilter = filter;
        booking.status = update.$set.status;
        return populateQuery(booking);
      },
    },
    getUserDataFromReq: async () => ({id: 'farmer-accepted'}),
    isAuthenticationError,
  });
  const response = createResponse();

  await handlers.updateBookingStatus(
    {params: {id: 'booking-accepted'}, body: {status: 'accepted'}},
    response,
  );

  assert.deepEqual(bookingFilter, {_id: 'booking-accepted', status: 'pending'});
  assert.equal(booking.status, 'accepted');
  assert.equal(stockChanged, false);
  assert.equal(response.body, booking);
});

test('does not restore stock if another update already changed the order', async () => {
  const booking = {
    _id: 'booking-race',
    status: 'pending',
    quantity: 2,
    place: {_id: 'place-race', owner: 'farmer-race', quantityAvailable: 8},
  };
  let stockChanged = false;
  const handlers = createBookingHandlers({
    Place: {
      updateOne: async () => {
        stockChanged = true;
      },
    },
    Booking: {
      findById: () => populateQuery(booking),
      findOneAndUpdate: () => populateQuery(null),
    },
    getUserDataFromReq: async () => ({id: 'farmer-race'}),
    isAuthenticationError,
  });
  const response = createResponse();

  await handlers.updateBookingStatus(
    {params: {id: 'booking-race'}, body: {status: 'rejected'}},
    response,
  );

  assert.equal(response.statusCode, 409);
  assert.equal(stockChanged, false);
});

test('claims delivery orders atomically for one delivery agent', async () => {
  const assignedBooking = {_id: 'booking-4', status: 'assigned'};
  let filter;
  let update;
  const handlers = createBookingHandlers({
    Place: {},
    Booking: {
      findOneAndUpdate: (query, changes) => {
        filter = query;
        update = changes;
        return populateQuery(assignedBooking);
      },
    },
    getUserDataFromReq: async () => ({id: 'delivery-1'}),
    isAuthenticationError,
  });
  const response = createResponse();

  await handlers.claimDeliveryOrder({params: {id: 'booking-4'}}, response);

  assert.deepEqual(filter, {
    _id: 'booking-4',
    status: 'accepted',
    deliveryAgent: {$exists: false},
  });
  assert.deepEqual(update, {$set: {status: 'assigned', deliveryAgent: 'delivery-1'}});
  assert.equal(response.body, assignedBooking);
});

test('completes delivery only for the agent who claimed it', async () => {
  const deliveredBooking = {_id: 'booking-5', status: 'delivered'};
  let filter;
  let update;
  const handlers = createBookingHandlers({
    Place: {},
    Booking: {
      findOneAndUpdate: (query, changes) => {
        filter = query;
        update = changes;
        return populateQuery(deliveredBooking);
      },
    },
    getUserDataFromReq: async () => ({id: 'delivery-2'}),
    isAuthenticationError,
  });
  const response = createResponse();

  await handlers.completeDeliveryOrder({params: {id: 'booking-5'}}, response);

  assert.deepEqual(filter, {
    _id: 'booking-5',
    status: 'assigned',
    deliveryAgent: 'delivery-2',
  });
  assert.deepEqual(update, {$set: {status: 'delivered'}});
  assert.equal(response.body, deliveredBooking);
});
