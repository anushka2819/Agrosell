import {useContext, useEffect, useMemo, useState} from 'react';
import axios from 'axios';
import {Link} from 'react-router-dom';
import Image from '../Components/Image.jsx';
import {UserContext} from '../UserContext.jsx';
import {getProductCategoryLabel, PRODUCT_CATEGORIES} from '../productCategories.js';
import './Marketplace.css';

export default function IndexPage() {
  const {user, ready} = useContext(UserContext);
  const [places, setPlaces] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    axios.get('/places')
      .then(({data}) => {
        if (!Array.isArray(data)) {
          throw new Error('Marketplace response must be a list.');
        }
        if (active) setPlaces(data);
      })
      .catch((requestError) => {
        if (!active) return;
        console.error('Failed to load marketplace listings:', requestError.message);
        setError('We could not load marketplace listings. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredPlaces = useMemo(() => {
    if (selectedCategory === 'all') return places;
    return places.filter((place) => (place.category || 'other') === selectedCategory);
  }, [places, selectedCategory]);
  const selectedCategoryLabel = selectedCategory === 'all'
    ? 'items'
    : getProductCategoryLabel(selectedCategory).toLowerCase();

  return (
    <main className="marketplace-page">
      <header className="marketplace-heading">
        <div>
          <p className="marketplace-eyebrow">Agrosell marketplace</p>
          <h1>Fresh produce, closer to you.</h1>
          <p className="marketplace-intro">
            Explore produce shared by farmers and connect directly with sellers.
          </p>
        </div>
        {ready && !user && (
          <Link className="marketplace-action" to="/register">Join Agrosell</Link>
        )}
      </header>

      <nav className="marketplace-categories" aria-label="Product categories">
        <button
          type="button"
          className={`marketplace-category${selectedCategory === 'all' ? ' marketplace-category--active' : ''}`}
          aria-pressed={selectedCategory === 'all'}
          onClick={() => setSelectedCategory('all')}
        >
          All items
        </button>
        {PRODUCT_CATEGORIES.map((category) => (
          <button
            type="button"
            className={`marketplace-category${selectedCategory === category.value ? ' marketplace-category--active' : ''}`}
            aria-pressed={selectedCategory === category.value}
            key={category.value}
            onClick={() => setSelectedCategory(category.value)}
          >
            {category.label}
          </button>
        ))}
      </nav>

      {loading && <p className="marketplace-message" role="status">Loading marketplace…</p>}
      {!loading && error && <p className="marketplace-message marketplace-message--error" role="alert">{error}</p>}
      {!loading && !error && filteredPlaces.length === 0 && (
        <section className="marketplace-empty">
          <span className="marketplace-empty-icon" aria-hidden="true">🌱</span>
          <h2>{places.length === 0 ? 'No produce listed yet' : `No ${selectedCategoryLabel} listed yet`}</h2>
          <p>
            {places.length === 0
              ? 'Farmer listings will appear here as soon as they are published.'
              : 'Try another product type, or view all available produce.'}
          </p>
          {places.length === 0 && user?.role === 'farmer' ? (
            <Link className="marketplace-action" to="/account/places/new">List your produce</Link>
          ) : places.length > 0 && selectedCategory !== 'all' ? (
            <button type="button" className="marketplace-action marketplace-clear" onClick={() => setSelectedCategory('all')}>
              View all items
            </button>
          ) : null}
        </section>
      )}

      {!loading && !error && selectedCategory !== 'all' && filteredPlaces.length > 0 && (
        <p className="marketplace-results-count" role="status">
          {filteredPlaces.length} {filteredPlaces.length === 1 ? 'listing' : 'listings'} found
        </p>
      )}

      {!loading && !error && filteredPlaces.length > 0 && (
        <section className="marketplace-grid" aria-label="Available produce">
          {filteredPlaces.map((place) => {
            return (
              <Link className="marketplace-card" to={`/place/${place._id}`} key={place._id}>
                <div className="marketplace-card-media">
                  {place.photos?.[0] ? (
                    <Image className="marketplace-card-image" src={place.photos[0]} alt={place.title || 'Produce'} />
                  ) : (
                    <div className="marketplace-card-placeholder" aria-hidden="true">🌱</div>
                  )}
                </div>
                <div className="marketplace-card-content">
                  <span className="marketplace-card-category">{getProductCategoryLabel(place.category)}</span>
                  <div className="marketplace-card-title">
                    <h2>{place.title || 'Fresh produce'}</h2>
                    {place.price != null && <span>₹{place.price}<small> / kg</small></span>}
                  </div>
                  {place.address && <p className="marketplace-card-location">{place.address}</p>}
                  {(place.quantityAvailable ?? place.maxGuests) != null && (
                    <p className="marketplace-card-stock">{place.quantityAvailable ?? place.maxGuests} kg available</p>
                  )}
                  {place.description && <p className="marketplace-card-description">{place.description}</p>}
                </div>
              </Link>
            );
          })}
        </section>
      )}
    </main>
  );
}
