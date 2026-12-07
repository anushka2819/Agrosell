import {useContext, useEffect, useState} from "react";
import axios from "axios";
import PlaceImg from "../Components/PlaceImg";
import {Link, Navigate} from "react-router-dom";
import AccountNav from "../Components/AccountNav";
import {UserContext} from "../UserContext.jsx";

export default function BookingsPage() {
  const {user, ready} = useContext(UserContext);
  const isFarmer = user?.role === 'farmer';
  const endpoint = isFarmer ? '/seller-bookings' : '/bookings';
  const [bookings,setBookings] = useState([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [actionError,setActionError] = useState('');
  const [updatingId,setUpdatingId] = useState('');

  useEffect(() => {
    if (!ready || !['farmer', 'vendor'].includes(user?.role)) return undefined;

    let active = true;
    setLoading(true);
    setError('');
    axios.get(endpoint)
      .then(({data}) => {
        if (active) setBookings(Array.isArray(data) ? data : []);
      })
      .catch((requestError) => {
        if (!active) return;
        console.error('Failed to load orders:', requestError.message);
        setError('Orders could not be loaded. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [endpoint, ready, user]);

  async function updateOrderStatus(bookingId, status) {
    setActionError('');
    setUpdatingId(bookingId);
    try {
      const {data} = await axios.patch(`/bookings/${bookingId}/status`, {status});
      setBookings((current) => current.map((booking) => (
        booking._id === bookingId ? data : booking
      )));
    } catch (requestError) {
      console.error('Failed to update order status:', requestError.message);
      setActionError(requestError.response?.data?.error || 'The order status could not be updated.');
    } finally {
      setUpdatingId('');
    }
  }

  if (ready && !user) return <Navigate to="/login" replace />;
  if (ready && user?.role === 'delivery') return <Navigate to="/delivery" replace />;

  return (
    <main className="container mx-auto px-4 pb-10">
      <AccountNav />
      <header className="mb-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-green-700">
          {isFarmer ? 'Farmer dashboard' : 'Vendor dashboard'}
        </p>
        <h1 className="mt-1 text-3xl font-semibold">
          {isFarmer ? 'Orders for your products' : 'My orders'}
        </h1>
      </header>

      {loading && <p className="py-8 text-center text-gray-600" role="status">Loading orders…</p>}
      {!loading && error && <p className="py-4 text-red-700" role="alert">{error}</p>}
      {!loading && actionError && <p className="py-4 text-red-700" role="alert">{actionError}</p>}

      {!loading && !error && bookings.length === 0 && (
        <section className="mx-auto my-8 max-w-xl rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-green-50 text-2xl" aria-hidden="true">🌱</div>
          <h2 className="text-2xl font-semibold text-gray-900">
            {isFarmer ? 'No orders for your products yet' : 'No bookings yet'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-gray-600">
            {isFarmer
              ? 'When a vendor orders your produce, it will appear here for you to confirm.'
              : 'When you order produce, your orders will appear here. Explore the marketplace to find something to buy.'}
          </p>
          {isFarmer ? (
            <Link className="mt-5 inline-flex rounded-full bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800" to="/account/places/new">
              List a product
            </Link>
          ) : (
            <Link className="mt-5 inline-flex rounded-full bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800" to="/vendor">
              Explore marketplace
            </Link>
          )}
        </section>
      )}

      {!loading && !error && bookings.length > 0 && (
        <div className="grid gap-4">
          {bookings.map((booking) => (
            <article key={booking._id} className="grid gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:grid-cols-[150px_1fr]">
              <div className="h-32 overflow-hidden rounded-xl bg-gray-100">
                {booking.place && <PlaceImg place={booking.place} className="h-full w-full object-cover" />}
              </div>
              <div className="flex flex-col justify-between gap-4 sm:flex-row">
                <div>
                  <h2 className="text-xl font-semibold">{booking.place?.title || 'Produce order'}</h2>
                  <p className="mt-1 text-sm text-gray-600">{booking.place?.address}</p>
                  <p className="mt-3 text-sm">Quantity: <strong>{booking.quantity} kg</strong></p>
                  <p className="text-sm">Total: <strong>₹{Number(booking.price).toFixed(2)}</strong></p>
                  {isFarmer && (
                    <p className="mt-2 text-sm text-gray-600">
                      Ordered by {booking.user?.name || booking.name} · {booking.phone}
                    </p>
                  )}
                  <p className="mt-2 text-sm font-semibold capitalize text-green-800">
                    Status: {booking.status || 'pending'}
                  </p>
                </div>

                {isFarmer && booking.status === 'pending' ? (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      className="rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60"
                      disabled={updatingId === booking._id}
                      onClick={() => updateOrderStatus(booking._id, 'accepted')}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                      disabled={updatingId === booking._id}
                      onClick={() => updateOrderStatus(booking._id, 'rejected')}
                    >
                      Reject
                    </button>
                  </div>
                ) : !isFarmer ? (
                  <Link className="self-end text-sm font-semibold text-green-800 underline" to={`/account/bookings/${booking._id}`}>
                    View order
                  </Link>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
