import {Link, useParams} from "react-router-dom";
import {useEffect, useState} from "react";
import axios from "axios";
import PlaceImg from "../Components/PlaceImg";

export default function BookingPage() {
  const {id} = useParams();
  const [booking,setBooking] = useState(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');

  useEffect(() => {
    let active = true;
    axios.get('/bookings')
      .then(({data}) => {
        const foundBooking = Array.isArray(data)
          ? data.find((item) => item._id === id)
          : null;
        if (active) setBooking(foundBooking || null);
      })
      .catch((requestError) => {
        if (!active) return;
        console.error('Failed to load order details:', requestError.message);
        setError('Order details could not be loaded. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <p className="py-8 text-center" role="status">Loading order…</p>;
  if (error) return <p className="py-8 text-center text-red-700" role="alert">{error}</p>;
  if (!booking) {
    return (
      <section className="mx-auto my-10 max-w-xl text-center">
        <h1 className="text-2xl font-semibold">Order not found</h1>
        <Link className="mt-4 inline-flex text-green-800 underline" to="/account/bookings">Back to my orders</Link>
      </section>
    );
  }

  return (
    <main className="mx-auto my-8 w-full max-w-3xl">
      <h1 className="text-3xl font-semibold">Order details</h1>
      <section className="mt-6 overflow-hidden rounded-2xl border bg-white shadow-sm">
        <div className="grid gap-6 p-6 sm:grid-cols-[180px_1fr]">
          <div className="h-40 overflow-hidden rounded-xl bg-gray-100">
            {booking.place && <PlaceImg place={booking.place} className="h-full w-full object-cover" />}
          </div>
          <div>
            <h2 className="text-2xl font-semibold">{booking.place?.title || 'Produce order'}</h2>
            <p className="mt-1 text-gray-600">{booking.place?.address}</p>
            <dl className="mt-5 grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-gray-500">Quantity</dt>
                <dd className="font-semibold">{booking.quantity} kg</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Order status</dt>
                <dd className="font-semibold capitalize">{booking.status || 'pending'}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500">Estimated total</dt>
                <dd className="font-semibold">₹{Number(booking.price).toFixed(2)}</dd>
              </div>
            </dl>
          </div>
        </div>
        <p className="border-t bg-green-50 px-6 py-4 text-sm text-green-900">
          The farmer will confirm your order and contact you using the details provided.
        </p>
      </section>
    </main>
  );
}
