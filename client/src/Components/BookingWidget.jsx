import {useContext, useEffect, useState} from "react";
import axios from "axios";
import {Link, Navigate} from "react-router-dom";
import {UserContext} from "../UserContext.jsx";
import PropTypes from "prop-types";

export default function BookingWidget({place}) {
  const [quantity, setQuantity] = useState(1);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [redirect, setRedirect] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const {user, ready} = useContext(UserContext);
  const availableQuantity = Number(place.quantityAvailable ?? place.maxGuests ?? 0);
  const totalPrice = Number(quantity) * Number(place.price);

  useEffect(() => {
    if (user) setName(user.name || '');
  }, [user]);

  async function placeOrder(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const {data} = await axios.post('/bookings', {
        place: place._id,
        quantity: Number(quantity),
        name,
        phone,
      });
      setRedirect(`/account/bookings/${data._id}`);
    } catch (requestError) {
      console.error('Failed to place produce order:', requestError.message);
      setError(requestError.response?.data?.error || 'Your order could not be placed. Please try again.');
      setSubmitting(false);
    }
  }

  if (redirect) {
    return <Navigate to={redirect} replace />;
  }

  if (!ready) {
    return <p className="rounded-2xl bg-white p-5 text-gray-600" role="status">Checking your account…</p>;
  }

  if (!user) {
    return (
      <section className="rounded-2xl bg-white p-5 shadow">
        <h2 className="text-xl font-semibold">Ready to order?</h2>
        <p className="mt-2 text-sm text-gray-600">Log in with a vendor account to order this product.</p>
        <Link className="mt-4 inline-flex rounded-full bg-green-700 px-5 py-3 font-semibold text-white" to="/login">
          Log in to order
        </Link>
      </section>
    );
  }

  if (user.role !== 'vendor') {
    return (
      <p className="rounded-2xl bg-white p-5 text-sm text-gray-600">
        Ordering is available to vendor accounts. You can still browse product details.
      </p>
    );
  }

  if (availableQuantity <= 0) {
    return <p className="rounded-2xl bg-white p-5 font-semibold text-gray-700">This product is out of stock.</p>;
  }

  return (
    <form className="rounded-2xl bg-white p-5 shadow" onSubmit={placeOrder}>
      <p className="text-sm font-medium text-gray-500">Price per kg</p>
      <p className="text-2xl font-bold text-green-800">₹{place.price}</p>
      <p className="mt-1 text-sm text-gray-600">{availableQuantity} kg available</p>

      <label className="mt-5 grid gap-2 text-sm font-medium text-gray-700">
        Quantity to order (kg)
        <input
          className="rounded-xl border border-gray-300 p-3"
          type="number"
          min="0.1"
          max={availableQuantity}
          step="0.1"
          required
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
        />
      </label>

      <label className="mt-4 grid gap-2 text-sm font-medium text-gray-700">
        Contact name
        <input
          className="rounded-xl border border-gray-300 p-3"
          required
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>

      <label className="mt-4 grid gap-2 text-sm font-medium text-gray-700">
        Contact phone
        <input
          className="rounded-xl border border-gray-300 p-3"
          type="tel"
          required
          maxLength={30}
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="Phone number for order coordination"
        />
      </label>

      <div className="mt-5 flex items-center justify-between border-t pt-4 font-semibold">
        <span>Estimated total</span>
        <span>₹{Number.isFinite(totalPrice) ? totalPrice.toFixed(2) : '0.00'}</span>
      </div>
      <p className="mt-3 text-xs leading-5 text-gray-500">
        Your order will be sent to the farmer for confirmation. No online payment is taken here.
      </p>
      {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
      <button
        className="mt-5 w-full rounded-full bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
        type="submit"
        disabled={submitting}
      >
        {submitting ? 'Placing order…' : 'Place order'}
      </button>
    </form>
  );
}

BookingWidget.propTypes = {
  place: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    price: PropTypes.number.isRequired,
    quantityAvailable: PropTypes.number,
    maxGuests: PropTypes.number,
  }).isRequired,
};
