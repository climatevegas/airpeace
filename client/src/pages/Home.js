import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import SearchForm from '../components/SearchForm';
import FlightCard from '../components/FlightCard';
import { API_BASE, formatDefaultDate } from '../api';

const WIKI = 'https://upload.wikimedia.org/wikipedia/commons/thumb';

// Destinations shown as clickable picture cards (airpeace.com style).
// Photos are real city photos, hotlinked from Wikimedia Commons (verified).
const DESTINATIONS = [
  { city: 'London', code: 'LHR', country: 'United Kingdom', img: `${WIKI}/1/1d/City_of_London_skyline_from_Tower_Bridge.jpg/1280px-City_of_London_skyline_from_Tower_Bridge.jpg` },
  { city: 'Lagos', code: 'LOS', country: 'Nigeria', img: `${WIKI}/b/b6/Lagos-centre-from-executive-lounge-Continental-hotel-2026-IMG_7970.jpg/1280px-Lagos-centre-from-executive-lounge-Continental-hotel-2026-IMG_7970.jpg` },
  { city: 'Abuja', code: 'ABV', country: 'Nigeria', img: `${WIKI}/8/83/Abuja_City_view.jpg/1280px-Abuja_City_view.jpg` },
  { city: 'Antigua & Barbuda', code: 'ANU', country: 'Caribbean', img: `${WIKI}/d/d1/Antigua_-_Harbour_of_St._John%27s.jpg/1280px-Antigua_-_Harbour_of_St._John%27s.jpg` },
  { city: 'Douala', code: 'DLA', country: 'Cameroon', img: `${WIKI}/c/c2/Douala_city.jpg/1280px-Douala_city.jpg` },
  { city: 'Libreville', code: 'LBV', country: 'Gabon', img: `${WIKI}/2/25/Libreville%2C_Baie_des_Rois.jpg/1280px-Libreville%2C_Baie_des_Rois.jpg` },
  { city: 'Bamako', code: 'BKO', country: 'Mali', img: `${WIKI}/4/46/Dan_Flore_Bamako-Mali-Boat-on-the-Niger-River-and-King-Fahd-Bridge.jpg/1280px-Dan_Flore_Bamako-Mali-Boat-on-the-Niger-River-and-King-Fahd-Bridge.jpg` },
  { city: 'Conakry', code: 'CKY', country: 'Guinea', img: `${WIKI}/6/6e/Conakry_city%2CGuinea.jpg/1280px-Conakry_city%2CGuinea.jpg` },
];

const returnDefaultDate = () => {
  const d = new Date();
  d.setDate(d.getDate() + 21);
  return d.toISOString().slice(0, 10);
};

const CABIN_LABELS = {
  economy: 'Economy',
  premium_economy: 'Premium Economy',
  business: 'Business',
  first: 'First'
};

const Home = ({ discountClaimed, onSelectFlight, currency }) => {
  const [searchParams, setSearchParams] = useState({
    origin: 'LOS',
    destination: 'LHR',
    departureDate: formatDefaultDate(),
    returnDate: returnDefaultDate(),
    adults: 1,
    tripType: 'one-way',
    cabin: 'economy'
  });
  const [outbound, setOutbound] = useState([]);
  const [returnLegs, setReturnLegs] = useState([]);
  const [outboundChoice, setOutboundChoice] = useState(null); // round-trip step 1
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [source, setSource] = useState(null);

  const isReturn = searchParams.tripType === 'return';

  const fetchFlights = useCallback(async () => {
    setLoading(true);
    setError(null);
    setOutboundChoice(null);
    try {
      const response = await axios.get(`${API_BASE}/flights/search`, {
        params: searchParams
      });
      const data = response.data;
      setSource(data.source);
      if (data.tripType === 'return') {
        setOutbound(data.outbound || []);
        setReturnLegs(data.return || []);
      } else {
        setOutbound(data.flights || []);
        setReturnLegs([]);
      }
    } catch (err) {
      console.error('Failed to fetch flights:', err);
      setError(err.response?.data?.message || 'Could not connect to the flight service. Try again!');
      setOutbound([]);
      setReturnLegs([]);
    } finally {
      setLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchFlights();
  }, [fetchFlights]);

  const handleSubmit = (values) => {
    const next = values.returnDate ? values : { ...values, returnDate: returnDefaultDate() };
    setSearchParams(next);
  };

  // Clicking a destination picture card fills the "To" field and searches
  const handleDestinationClick = (dest) => {
    setSearchParams((v) => ({ ...v, destination: dest.code, tripType: v.tripType }));
    document.getElementById('book')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSelectOutbound = (flight) => {
    if (!isReturn) {
      onSelectFlight(flight); // one-way → straight to checkout
      return;
    }
    setOutboundChoice(flight); // round trip → pick the return leg next
  };

  const handleSelectReturn = (flight) => {
    onSelectFlight({ outbound: outboundChoice, return: flight, tripType: 'return' });
  };

  const cityName = (code) => DESTINATIONS.find((d) => d.code === code)?.city || code;

  return (
    <div className="home">
      {/* ---------- Hero (flyairpeace.com style) ---------- */}
      <section className="hero">
        <div className="container hero-inner">
          <p className="hero-kicker">WELCOME ABOARD</p>
          <h1 className="hero-title">
            Fly to London, Lagos, Antigua,<br />Douala &amp; beyond
          </h1>
          <p className="hero-sub">
            Book with confidence across Nigeria, West Africa, the Caribbean and international routes.
          </p>
          <div className="hero-pills">
            {DESTINATIONS.map((d) => (
              <button
                key={d.code}
                type="button"
                className="hero-pill"
                onClick={() => handleDestinationClick(d)}
                title={`Search flights to ${d.city}`}
              >
                {d.city}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Booking widget ---------- */}
      <div className="container booking-wrap">
        <SearchForm
          key={`${searchParams.origin}-${searchParams.destination}-${searchParams.tripType}`}
          initialValues={searchParams}
          onSubmit={handleSubmit}
          loading={loading}
        />
      </div>

      {/* ---------- Dynamic thank-you / promo banner ---------- */}
      <div className="container">
        <section className={`promo-banner ${discountClaimed ? 'returning' : 'new-user'}`} id="promos">
          {discountClaimed ? (
            <>
              <div className="promo-copy">
                <h2>💖 THANK YOU FOR FLYING WITH US!</h2>
                <p>You&apos;ve claimed your 30% discount — every price below is already reduced for you.</p>
              </div>
              <div className="promo-tag promo-tag--on">30% OFF ACTIVE</div>
            </>
          ) : (
            <>
              <div className="promo-copy">
                <h2>🎉 A SPECIAL WAY OF THANKING YOU</h2>
                <p>
                  For being with us all this while — claim your <strong>30% first-time discount</strong> and
                  every fare on this page drops instantly.
                </p>
              </div>
              <div className="promo-tag">-30% TODAY</div>
            </>
          )}
        </section>
      </div>

      {/* ---------- Results: outbound (step 1 of round trip) ---------- */}
      <main className="container results-section">
        <div className="results-head">
          <h2>
            {cityName(searchParams.origin)} → {cityName(searchParams.destination)}
            <span className="results-date"> · {searchParams.departureDate}</span>
            {isReturn && (
              <span className="results-date"> → {searchParams.returnDate}</span>
            )}
            <span className="trip-badge">{isReturn ? 'Round trip' : 'One way'}</span>
            {searchParams.cabin && searchParams.cabin !== 'economy' && (
              <span className="trip-badge cabin-badge">{CABIN_LABELS[searchParams.cabin] || ''}</span>
            )}
          </h2>
          {source === 'mock' && (
            <span className="source-note" title="Add DUFFEL_API_KEY in server/.env for live fares">
              Demo fares (live provider not connected)
            </span>
          )}
          {source === 'duffel' && <span className="source-note source-live">Live fares · Duffel</span>}
        </div>

        <section className="flight-results">
          {loading ? (
            <p className="status-message">✈️ Searching for the best routes...</p>
          ) : error ? (
            <p className="error-message">{error}</p>
          ) : outbound.length === 0 ? (
            <p className="status-message">No flights found for this route. Try adjusting your dates!</p>
          ) : (
            <>
              <h3 className="leg-title">
                {isReturn ? 'Step 1 — Choose your outbound flight' : 'Available flights'}
              </h3>
              {outbound.map((flight) => (
                <FlightCard
                  key={flight.id}
                  flight={flight}
                  discountClaimed={discountClaimed}
                  onSelect={handleSelectOutbound}
                  selected={isReturn && outboundChoice?.id === flight.id}
                  currency={currency}
                />
              ))}
            </>
          )}
        </section>

        {/* ---------- Results: return leg (step 2 of round trip) ---------- */}
        {isReturn && outboundChoice && (
          <section className="flight-results return-legs" id="return-legs">
            <h3 className="leg-title">
              Step 2 — Choose your return flight ·{' '}
              <button className="link-btn" type="button" onClick={() => setOutboundChoice(null)}>
                change outbound
              </button>
            </h3>
            {returnLegs.length === 0 ? (
              <p className="status-message">No return flights found for this date.</p>
            ) : (
              returnLegs.map((flight) => (
                <FlightCard
                  key={flight.id}
                  flight={flight}
                  discountClaimed={discountClaimed}
                  onSelect={handleSelectReturn}
                  currency={currency}
                />
              ))
            )}
          </section>
        )}
      </main>

      {/* ---------- Destination cards with city pictures ---------- */}
      <section className="container destinations-section" id="destinations">
        <h2 className="section-title">Explore Destinations</h2>
        <p className="section-sub">Click any city to search flights there instantly.</p>
        <div className="dest-grid">
          {DESTINATIONS.map((dest) => (
            <button
              key={dest.code}
              type="button"
              className="dest-card"
              style={{ backgroundImage: `url('${dest.img}')` }}
              onClick={() => handleDestinationClick(dest)}
            >
              <span className="dest-overlay" />
              <span className="dest-info">
                <span className="dest-name">{dest.city}</span>
                <span className="dest-country">{dest.country}</span>
                <span className="dest-cta">Book Now →</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* ---------- Promos & Deals ---------- */}
      <section className="container deals-section" id="peace-advantage">
        <h2 className="section-title">Promos &amp; Deals</h2>
        <div className="deals-grid">
          <article className="deal-card">
            <div className="deal-art deal-art--1" />
            <h3>30% First-Time Discount</h3>
            <p>New here? Claim once and every booking this year is 30% off.</p>
          </article>
          <article className="deal-card">
            <div className="deal-art deal-art--2" />
            <h3>Pay Small Small</h3>
            <p>Spread your flights on flexible instalments with our partners.</p>
          </article>
          <article className="deal-card">
            <div className="deal-art deal-art--3" />
            <h3>20kg Extra Baggage</h3>
            <p>Add baggage at booking and travel light on domestic routes.</p>
          </article>
        </div>
      </section>
    </div>
  );
};

export default Home;
