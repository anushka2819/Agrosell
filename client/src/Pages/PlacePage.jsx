import {Link, useParams} from "react-router-dom";
import {useEffect, useState} from "react";
import axios from "axios";
import BookingWidget from "../Components/BookingWidget";
import PlaceGallery from "../Components/PlaceGallery";
import AddressLink from "../Components/AddressLink";
import {getProductCategoryLabel} from "../productCategories.js";

export default function PlacePage() {
  const {id} = useParams();
  const [place,setPlace] = useState(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');

  useEffect(() => {
    if (!id) {
      return;
    }

    let active = true;
    setLoading(true);
    setError('');
    setPlace(null);

    axios.get(`/places/${id}`)
      .then(({data}) => {
        if (active) setPlace(data || null);
      })
      .catch((requestError) => {
        if (!active) return;
        console.error('Failed to load product details:', requestError.message);
        setError(requestError.response?.status === 404
          ? 'This product listing is no longer available.'
          : 'Product details could not be loaded. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <p className="container mx-auto px-4 py-8" role="status">Loading product…</p>;
  if (error) {
    return (
      <section className="container mx-auto px-4 py-8 text-center">
        <p className="text-red-700" role="alert">{error}</p>
        <Link className="mt-4 inline-flex text-green-800 underline" to="/vendor">Back to marketplace</Link>
      </section>
    );
  }
  if (!place) {
    return (
      <section className="container mx-auto px-4 py-8 text-center">
        <p>This product listing is no longer available.</p>
        <Link className="mt-4 inline-flex text-green-800 underline" to="/vendor">Back to marketplace</Link>
      </section>
    );
  }

  return (
    <div className="mt-4 bg-gray-100 -mx-8 px-8 pt-8">
      <h1 className="text-3xl">{place.title}</h1>
      <p className="mt-2 inline-flex rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-800">
        {getProductCategoryLabel(place.category)}
      </p>
      <AddressLink>{place.address}</AddressLink>
      <PlaceGallery place={place} />
      <div className="mt-8 mb-8 grid gap-8 grid-cols-1 md:grid-cols-[2fr_1fr]">
        <div>
          <div className="my-4 ">
            <h2 className="font-semibold text-2xl ">Description</h2>
            {place.description}
          </div>
          <p className="mt-4 font-semibold">
            Available quantity: {place.quantityAvailable ?? place.maxGuests ?? 0} {place.unit || 'kg'}
          </p>
        </div>
        <div>
          <BookingWidget place={place} />
        </div>
      </div>
    </div>
  );
}