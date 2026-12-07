import {Link, Navigate} from "react-router-dom";
import AccountNav from "../Components/AccountNav";
import {useContext, useEffect, useState} from "react";
import axios from "axios";
import PlaceImg from "../Components/PlaceImg";
import {UserContext} from "../UserContext.jsx";
import {getProductCategoryLabel} from "../productCategories.js";
export default function PlacesPage() {
  const {ready, user} = useContext(UserContext);
  const [places,setPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ready || user?.role !== 'farmer') return undefined;

    let active = true;
    axios.get('/user-places')
      .then(({data}) => {
        if (active) setPlaces(Array.isArray(data) ? data : []);
      })
      .catch((requestError) => {
        if (!active) return;
        console.error('Failed to load produce listings:', requestError.message);
        setError('Your produce listings could not be loaded. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ready, user]);

  if (!ready) return <p className="py-8 text-center" role="status">Checking your account…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'farmer') return <Navigate to="/" replace />;

  return (
    <div>
      <AccountNav />
        {places.length > 0 && (
        <div className="text-center">
          <Link className="inline-flex gap-1 bg-primary text-white py-2 px-6 rounded-full" to={'/account/places/new'}>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
              <path fillRule="evenodd" d="M12 3.75a.75.75 0 01.75.75v6.75h6.75a.75.75 0 010 1.5h-6.75v6.75a.75.75 0 01-1.5 0v-6.75H4.5a.75.75 0 010-1.5h6.75V4.5a.75.75 0 01.75-.75z" clipRule="evenodd" />
            </svg>
            Add new stock
          </Link>
        </div>
        )}
        <div className="mt-4 w-3/4 ml-48">
          {loading && <p className="py-8 text-center text-gray-600" role="status">Loading your listings…</p>}
          {!loading && error && <p className="py-8 text-center text-red-700" role="alert">{error}</p>}
          {!loading && !error && places.length === 0 && (
            <section className="mx-auto max-w-xl rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center">
              <h1 className="text-2xl font-semibold text-gray-900">No produce listed yet</h1>
              <p className="mx-auto mt-2 max-w-md text-gray-600">
                Add your first stock listing to show buyers what you have available.
              </p>
              <Link className="mt-5 inline-flex rounded-full bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800" to="/account/places/new">
                Add produce listing
              </Link>
            </section>
          )}
          {!loading && !error && places.length > 0 && places.map(place => (
            <Link key={place._id} to={'/account/places/'+place._id} className="flex cursor-pointer gap-4 bg-gray-100 p-4 rounded-2xl">
              <div className="mr-24 ml-64">
              <div className="flex  bg-gray-300 grow shrink-0">
                <PlaceImg place={place} />
              </div>
              </div>
              <div className="w-10/12">
              <div className="grow-0 shrink ">
                <h2 className="text-xl w-96">{place.title}</h2>
                <p className="mt-1 text-sm font-medium text-green-800">{getProductCategoryLabel(place.category)}</p>
                <p className="text-sm mt-2 w-96">{place.description}</p>
              </div>
              <p className="mt-4 text-sm font-semibold text-gray-700">
                {place.quantityAvailable ?? place.maxGuests ?? 0} kg available · ₹{place.price} / kg
              </p>

              </div>
            </Link>
          ))}
        </div>
    </div>
  );
}