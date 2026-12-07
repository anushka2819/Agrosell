import PhotosUploader from "../Components/PhotosUploader.jsx";
import {useContext, useEffect, useState} from "react";
import axios from "axios";
import AccountNav from "../Components/AccountNav";
import {Navigate, useParams} from "react-router-dom";
import {PRODUCT_CATEGORIES} from "../productCategories.js";
import {UserContext} from "../UserContext.jsx";

export default function PlacesFormPage() {
  const {id} = useParams();
  const {ready, user} = useContext(UserContext);
  const [title,setTitle] = useState('');
  const [address,setAddress] = useState('');
  const [category,setCategory] = useState('');
  const [addedPhotos,setAddedPhotos] = useState([]);
  const [description,setDescription] = useState('');
  const [quantityAvailable,setQuantityAvailable] = useState(1);
  const [price,setPrice] = useState(0);
  const [loading,setLoading] = useState(Boolean(id));
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [redirect,setRedirect] = useState(false);

  useEffect(() => {
    if (!id || !ready || user?.role !== 'farmer') return undefined;

    let active = true;
    axios.get(`/places/${id}`)
      .then(({data}) => {
        if (!active) return;
        setTitle(data.title || '');
        setAddress(data.address || '');
        setCategory(data.category || 'other');
        setAddedPhotos(Array.isArray(data.photos) ? data.photos : []);
        setDescription(data.description || '');
        setQuantityAvailable(data.quantityAvailable ?? data.maxGuests ?? 1);
        setPrice(data.price ?? 0);
      })
      .catch((requestError) => {
        if (!active) return;
        console.error('Failed to load product listing:', requestError.message);
        setError('This product listing could not be loaded. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, ready, user]);

  async function savePlace(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    const productData = {
      title: title.trim(),
      address: address.trim(),
      category,
      addedPhotos,
      description: description.trim(),
      quantityAvailable: Number(quantityAvailable),
      unit: 'kg',
      price: Number(price),
    };

    try {
      if (id) {
        await axios.put('/places', {id, ...productData});
      } else {
        await axios.post('/places', productData);
      }
      setRedirect(true);
    } catch (requestError) {
      console.error('Failed to save product listing:', requestError.message);
      setError(requestError.response?.data?.error || 'Your product could not be saved. Please try again.');
      setSaving(false);
    }
  }

  if (redirect) {
    return <Navigate to="/account/places" replace />;
  }
  if (!ready) {
    return <p className="py-8 text-center" role="status">Checking your account…</p>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'farmer') return <Navigate to="/" replace />;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-10">
      <AccountNav />
      {loading ? (
        <p className="py-8 text-center" role="status">Loading product listing…</p>
      ) : (
        <form className="rounded-2xl bg-white p-6 shadow-sm sm:p-8" onSubmit={savePlace}>
          <header className="mb-6">
            <p className="text-sm font-semibold uppercase tracking-wide text-green-700">Farmer marketplace</p>
            <h1 className="mt-1 text-3xl font-semibold text-gray-900">{id ? 'Edit product' : 'List a product'}</h1>
            <p className="mt-2 text-gray-600">Add clear details so buyers can find and order your produce.</p>
          </header>

          <div className="grid gap-5 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-medium text-gray-700">
              Product name
              <input
                className="rounded-xl border border-gray-300 p-3 font-normal"
                required
                maxLength={100}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Fresh tomatoes"
              />
            </label>

            <label className="grid gap-2 text-sm font-medium text-gray-700">
              Product type
              <select
                className="rounded-xl border border-gray-300 bg-white p-3 font-normal"
                required
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option value="" disabled>Select a type</option>
                {PRODUCT_CATEGORIES.map((itemType) => (
                  <option value={itemType.value} key={itemType.value}>{itemType.label}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="mt-5 grid gap-2 text-sm font-medium text-gray-700">
            Location
            <input
              className="rounded-xl border border-gray-300 p-3 font-normal"
              required
              maxLength={200}
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="Village, city, district"
            />
          </label>

          <label className="mt-5 grid gap-2 text-sm font-medium text-gray-700">
            Description
            <textarea
              className="min-h-28 rounded-xl border border-gray-300 p-3 font-normal"
              required
              maxLength={1000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe quality, harvest, packaging, or other useful details"
            />
          </label>

          <div className="mt-5">
            <h2 className="text-sm font-medium text-gray-700">Product photos</h2>
            <p className="mt-1 text-sm text-gray-500">Upload photos from your device. The first photo is the cover image.</p>
            <PhotosUploader addedPhotos={addedPhotos} onChange={setAddedPhotos} />
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-medium text-gray-700">
              Quantity available (kg)
              <input
                className="rounded-xl border border-gray-300 p-3 font-normal"
                type="number"
                min="0.1"
                step="0.1"
                required
                value={quantityAvailable}
                onChange={(event) => setQuantityAvailable(event.target.value)}
              />
            </label>

            <label className="grid gap-2 text-sm font-medium text-gray-700">
              Price per kg (₹)
              <input
                className="rounded-xl border border-gray-300 p-3 font-normal"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={price}
                onChange={(event) => setPrice(event.target.value)}
              />
            </label>
          </div>

          {error && <p className="mt-5 text-sm text-red-700" role="alert">{error}</p>}
          <button
            className="mt-6 inline-flex min-h-12 items-center rounded-full bg-green-700 px-6 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
            type="submit"
            disabled={saving}
          >
            {saving ? 'Saving…' : id ? 'Save changes' : 'Publish product'}
          </button>
        </form>
      )}
    </div>
  );
}
