import React, { useState } from 'react';
import AirportInput from './AirportInput';

/**
 * Booking widget with the trip-type toggle airline sites use:
 * One way ⇄ Return (return date appears only for round trips).
 * City/airport fields get live autocomplete suggestions.
 */
const SearchForm = ({ initialValues, onSubmit, loading }) => {
  const [values, setValues] = useState(initialValues);
  const [tripType, setTripType] = useState(initialValues.tripType || 'one-way');

  const updateField = (field) => (value) => {
    setValues((v) => ({ ...v, [field]: value }));
  };

  const handleTripChange = (type) => {
    setTripType(type);
    setValues((v) => ({ ...v, tripType: type }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({ ...values, tripType });
  };

  return (
    <div className="booking-wrap-inner" id="book">
      {/* ---------- Trip type toggle (airpeace.com style) ---------- */}
      <div className="trip-toggle" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tripType === 'one-way'}
          className={`trip-option ${tripType === 'one-way' ? 'active' : ''}`}
          onClick={() => handleTripChange('one-way')}
        >
          One way
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tripType === 'return'}
          className={`trip-option ${tripType === 'return' ? 'active' : ''}`}
          onClick={() => handleTripChange('return')}
        >
          Return
        </button>
      </div>

      <form className="booking-bar" onSubmit={handleSubmit}>
        <AirportInput
          label="From"
          value={values.origin}
          onChange={updateField('origin')}
          placeholder="City or airport"
        />

        <button
          type="button"
          className="swap-btn"
          aria-label="Swap origin and destination"
          onClick={() =>
            setValues((v) => ({ ...v, origin: v.destination, destination: v.origin }))
          }
        >
          ⇄
        </button>

        <AirportInput
          label="To"
          value={values.destination}
          onChange={updateField('destination')}
          placeholder="City or airport"
        />

        <div className="booking-field">
          <label htmlFor="departureDate">Depart</label>
          <input
            id="departureDate"
            className="booking-input"
            type="date"
            value={values.departureDate}
            onChange={(e) => updateField('departureDate')(e.target.value)}
            required
          />
        </div>

        {tripType === 'return' && (
          <div className="booking-field">
            <label htmlFor="returnDate">Return</label>
            <input
              id="returnDate"
              className="booking-input"
              type="date"
              value={values.returnDate || ''}
              min={values.departureDate}
              onChange={(e) => updateField('returnDate')(e.target.value)}
              required
            />
          </div>
        )}

        <div className="booking-field booking-field--sm">
          <label htmlFor="adults">Passengers</label>
          <select
            id="adults"
            className="booking-input"
            value={values.adults}
            onChange={(e) => updateField('adults')(Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'Adult' : 'Adults'}
              </option>
            ))}
          </select>
        </div>

        <div className="booking-field booking-field--sm">
          <label htmlFor="cabin">Cabin</label>
          <select
            id="cabin"
            className="booking-input"
            value={values.cabin || 'economy'}
            onChange={(e) => updateField('cabin')(e.target.value)}
          >
            <option value="economy">Economy</option>
            <option value="premium_economy">Premium Economy</option>
            <option value="business">Business</option>
            <option value="first">First</option>
          </select>
        </div>

        <button type="submit" className="btn-search" disabled={loading}>
          {loading ? 'Searching...' : tripType === 'return' ? 'Search Round Trip' : 'Search Flights'}
        </button>
      </form>
    </div>
  );
};

export default SearchForm;
