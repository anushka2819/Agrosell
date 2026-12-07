function createBookingHandlers({Booking, Place, getUserDataFromReq, isAuthenticationError}) {
  async function createBooking(req, res) {
    let reservedStock;
    try {
      const userData = await getUserDataFromReq(req);
      const placeId = req.body?.place;
      const quantity = Number(req.body?.quantity);
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';

      if (!placeId || !Number.isFinite(quantity) || quantity <= 0 || !name || !phone) {
        return res.status(400).json({error: 'Enter the quantity, your name, and a phone number.'});
      }

      const place = await Place.findById(placeId);
      if (!place) return res.status(404).json({error: 'Product listing not found.'});
      if (String(place.owner) === String(userData.id)) {
        return res.status(400).json({error: 'You cannot place an order for your own product.'});
      }

      const price = Number(place.price);
      const inventoryField = place.quantityAvailable != null ? 'quantityAvailable' : 'maxGuests';
      if (!Number.isFinite(price) || price <= 0) {
        return res.status(409).json({error: 'This product is not currently available to order.'});
      }

      const updatedPlace = await Place.findOneAndUpdate(
        {_id: place._id, [inventoryField]: {$gte: quantity}},
        {$inc: {[inventoryField]: -quantity}},
        {new: true},
      );
      if (!updatedPlace) {
        return res.status(409).json({error: 'There is not enough stock for that quantity.'});
      }
      reservedStock = {placeId: place._id, inventoryField, quantity};

      const booking = await Booking.create({
        place: place._id,
        user: userData.id,
        quantity,
        name,
        phone,
        price: quantity * price,
        status: 'pending',
      });
      return res.status(201).json(booking);
    } catch (error) {
      if (reservedStock) {
        try {
          await Place.updateOne(
            {_id: reservedStock.placeId},
            {$inc: {[reservedStock.inventoryField]: reservedStock.quantity}},
          );
        } catch (rollbackError) {
          console.error('Failed to restore reserved product quantity:', rollbackError.name || 'unknown error');
        }
      }
      if (isAuthenticationError(error)) {
        return res.status(401).json({error: 'Not authenticated'});
      }
      console.error('Failed to create booking:', error.name || 'unknown error');
      return res.status(500).json({error: 'Failed to create booking'});
    }
  }

  async function listBookings(req, res) {
    try {
      const userData = await getUserDataFromReq(req);
      const bookings = await Booking.find({user:userData.id}).populate('place');
      return res.json(bookings);
    } catch (error) {
      if (isAuthenticationError(error)) {
        return res.status(401).json({error: 'Not authenticated'});
      }
      console.error('Failed to load bookings:', error.name || 'unknown error');
      return res.status(500).json({error: 'Failed to load bookings'});
    }
  }

  async function listSellerBookings(req, res) {
    try {
      const userData = await getUserDataFromReq(req);
      const places = await Place.find({owner:userData.id}).select('_id');
      const placeIds = places.map((place) => place._id);
      if (!placeIds.length) return res.json([]);

      const bookings = await Booking.find({place:{$in:placeIds}})
        .populate('place')
        .populate('user', 'name');
      return res.json(bookings);
    } catch (error) {
      if (isAuthenticationError(error)) {
        return res.status(401).json({error: 'Not authenticated'});
      }
      console.error('Failed to load seller orders:', error.name || 'unknown error');
      return res.status(500).json({error: 'Seller orders could not be loaded.'});
    }
  }

  async function updateBookingStatus(req, res) {
    let rejectedBookingId;
    try {
      const userData = await getUserDataFromReq(req);
      const status = req.body?.status;
      if (!['accepted', 'rejected'].includes(status)) {
        return res.status(400).json({error: 'Choose accepted or rejected.'});
      }

      const booking = await Booking.findById(req.params.id).populate('place');
      if (!booking) return res.status(404).json({error: 'Order not found.'});
      if (!booking.place) return res.status(404).json({error: 'Product listing not found.'});
      if (String(booking.place?.owner) !== String(userData.id)) {
        return res.status(403).json({error: 'You can only update orders for your own products.'});
      }
      if (booking.status !== 'pending') {
        return res.status(409).json({error: 'This order has already been updated.'});
      }

      const updatedBooking = await Booking.findOneAndUpdate(
        {_id: booking._id, status: 'pending'},
        {$set: {status}},
        {new: true},
      )
        .populate('place')
        .populate('user', 'name');
      if (!updatedBooking) {
        return res.status(409).json({error: 'This order has already been updated.'});
      }

      if (status === 'rejected') {
        const inventoryField = booking.place.quantityAvailable != null ? 'quantityAvailable' : 'maxGuests';
        const quantity = Number(booking.quantity);
        rejectedBookingId = booking._id;
        const result = await Place.updateOne(
          {_id: booking.place._id},
          {$inc: {[inventoryField]: quantity}},
        );
        if (result?.matchedCount === 0) {
          throw new Error('Product listing disappeared while restoring rejected order stock.');
        }
        rejectedBookingId = null;
      }

      return res.json(updatedBooking);
    } catch (error) {
      if (rejectedBookingId) {
        try {
          await Booking.updateOne(
            {_id: rejectedBookingId, status: 'rejected'},
            {$set: {status: 'pending'}},
          );
        } catch (rollbackError) {
          console.error('Failed to restore pending status after stock restoration failed:', rollbackError.name || 'unknown error');
        }
      }
      if (isAuthenticationError(error)) {
        return res.status(401).json({error: 'Not authenticated'});
      }
      console.error('Failed to update order:', error.name || 'unknown error');
      return res.status(500).json({error: 'Order could not be updated.'});
    }
  }

  async function listDeliveryOrders(req, res) {
    try {
      const userData = await getUserDataFromReq(req);
      const bookings = await Booking.find({
        $or: [
          {status: 'accepted', deliveryAgent: {$exists: false}},
          {deliveryAgent: userData.id, status: {$in: ['assigned', 'delivered']}},
        ],
      })
        .populate('place')
        .populate('user', 'name');
      return res.json(bookings);
    } catch (error) {
      if (isAuthenticationError(error)) {
        return res.status(401).json({error: 'Not authenticated'});
      }
      console.error('Failed to load delivery orders:', error.name || 'unknown error');
      return res.status(500).json({error: 'Delivery orders could not be loaded.'});
    }
  }

  async function claimDeliveryOrder(req, res) {
    try {
      const userData = await getUserDataFromReq(req);
      const booking = await Booking.findOneAndUpdate(
        {_id: req.params.id, status: 'accepted', deliveryAgent: {$exists: false}},
        {$set: {status: 'assigned', deliveryAgent: userData.id}},
        {new: true},
      ).populate('place');
      if (!booking) {
        return res.status(409).json({error: 'This delivery has already been assigned or is not ready.'});
      }
      return res.json(booking);
    } catch (error) {
      if (isAuthenticationError(error)) {
        return res.status(401).json({error: 'Not authenticated'});
      }
      console.error('Failed to claim delivery order:', error.name || 'unknown error');
      return res.status(500).json({error: 'Delivery order could not be assigned.'});
    }
  }

  async function completeDeliveryOrder(req, res) {
    try {
      const userData = await getUserDataFromReq(req);
      const booking = await Booking.findOneAndUpdate(
        {_id: req.params.id, status: 'assigned', deliveryAgent: userData.id},
        {$set: {status: 'delivered'}},
        {new: true},
      ).populate('place');
      if (!booking) {
        return res.status(409).json({error: 'This delivery is not assigned to you or is already complete.'});
      }
      return res.json(booking);
    } catch (error) {
      if (isAuthenticationError(error)) {
        return res.status(401).json({error: 'Not authenticated'});
      }
      console.error('Failed to complete delivery order:', error.name || 'unknown error');
      return res.status(500).json({error: 'Delivery order could not be completed.'});
    }
  }

  return {
    createBooking,
    listBookings,
    listSellerBookings,
    updateBookingStatus,
    listDeliveryOrders,
    claimDeliveryOrder,
    completeDeliveryOrder,
  };
}

module.exports = {createBookingHandlers};
