import {useContext, useEffect, useState} from 'react';
import axios from 'axios';
import PlaceImg from '../Components/PlaceImg';
import {Link, Navigate} from 'react-router-dom';
import {UserContext} from '../UserContext.jsx';

export default function Deliveryagent() {
  const {ready, user} = useContext(UserContext);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requiresLogin, setRequiresLogin] = useState(false);
  const [updatingId, setUpdatingId] = useState('');

  useEffect(() => {
    if (!ready || user?.role !== 'delivery') return undefined;

    let active = true;
    axios.get('/delivery-orders')
      .then(({data}) => {
        if (active) setBookings(Array.isArray(data) ? data : []);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) {
          setRequiresLogin(true);
          setError('Please log in to view delivery orders.');
          return;
        }
        console.error('Failed to load delivery orders:', requestError.message);
        setError('Delivery orders could not be loaded. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ready, user]);

  async function updateDelivery(bookingId, action) {
    setError('');
    setUpdatingId(bookingId);
    try {
      const {data} = await axios.patch(`/delivery-orders/${bookingId}/${action}`);
      setBookings((current) => current.map((booking) => (
        booking._id === bookingId ? data : booking
      )));
    } catch (requestError) {
      console.error('Failed to update delivery order:', requestError.message);
      setError(requestError.response?.data?.error || 'The delivery could not be updated.');
    } finally {
      setUpdatingId('');
    }
  }

  if (!ready) return <p className="container mx-auto px-4 py-8" role="status">Checking your account…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'delivery') return <Navigate to="/" replace />;

  return (
    <main className="container mx-auto px-4 pb-10">
      <h1 className="mb-2 mt-12 text-3xl font-bold">Delivery orders</h1>
      <p className="mb-8 text-gray-600">Claim accepted orders to deliver, then mark them complete.</p>
      {loading && <p role="status">Loading delivery orders…</p>}
      {!loading && error && (
        <div className="rounded-xl bg-gray-50 p-6 text-center" role="alert">
          <p>{error}</p>
          {requiresLogin && (
            <Link className="mt-4 inline-flex rounded-full bg-green-700 px-5 py-3 font-semibold text-white" to="/login">
              Login as a delivery agent
            </Link>
          )}
        </div>
      )}
      {!loading && !error && bookings.length === 0 && (
        <p className="rounded-xl bg-gray-50 p-6 text-center text-gray-600">
          No deliveries assigned yet. New delivery orders will appear here.
        </p>
      )}
      {!loading && !error && bookings.length > 0 && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {bookings.map((booking) => (
            <article key={booking._id} className="overflow-hidden rounded-xl bg-white shadow-md">
              <div className="flex h-48 items-center justify-center overflow-hidden bg-gray-100">
                {booking.place && <PlaceImg place={booking.place} className="h-full w-full object-cover" />}
              </div>
              <div className="p-4">
                <h2 className="mb-1 text-xl font-semibold">{booking.place?.title || 'Produce order'}</h2>
                <p className="text-sm text-gray-600">{booking.place?.address}</p>
                <p className="mt-3 text-sm">Quantity: <strong>{booking.quantity} kg</strong></p>
                <p className="text-sm">Buyer: <strong>{booking.user?.name || booking.name}</strong></p>
                <p className="text-sm">Contact: <strong>{booking.phone}</strong></p>
                <p className="mt-2 text-sm font-semibold capitalize text-green-800">Status: {booking.status}</p>
              </div>
              <div className="p-4 pt-0">
                {booking.status === 'accepted' && (
                  <button
                    className="w-full rounded-md bg-green-700 px-4 py-2 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
                    type="button"
                    disabled={updatingId === booking._id}
                    onClick={() => updateDelivery(booking._id, 'accept')}
                  >
                    {updatingId === booking._id ? 'Claiming…' : 'Accept delivery'}
                  </button>
                )}
                {booking.status === 'assigned' && (
                  <button
                    className="w-full rounded-md bg-green-700 px-4 py-2 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
                    type="button"
                    disabled={updatingId === booking._id}
                    onClick={() => updateDelivery(booking._id, 'complete')}
                  >
                    {updatingId === booking._id ? 'Updating…' : 'Mark delivered'}
                  </button>
                )}
                {booking.status === 'delivered' && (
                  <p className="text-center text-sm font-semibold text-green-800">Delivery completed</p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
