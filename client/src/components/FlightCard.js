import React from 'react';
import { formatDateTime, displayMoney } from '../api';

const FlightCard = ({ flight, discountClaimed, onSelect, selected, currency }) => {
  const basePrice = Number(flight.basePrice);
  const finalPrice = Number(flight.discountedPrice);
  const stops = flight.stops === 0 ? 'Non-stop' : `${flight.stops} stop${flight.stops > 1 ? 's' : ''}`;

  return (
    <article className={`flight-card ${selected ? 'flight-card--selected' : ''}`}>
      {/* Airline block */}
      <div className="fc-airline">
        <span className="fc-plane" aria-hidden="true">✈</span>
        <div className="fc-airline-info">
          <strong>{flight.flightNumber}</strong>
          <span>{flight.cabin ? flight.cabin.replace('_', ' ') : 'Economy'}</span>
        </div>
      </div>

      {/* Route & times */}
      <div className="fc-route">
        <div className="fc-point">
          <strong>{flight.origin}</strong>
          <span>{formatDateTime(flight.departureTime)}</span>
        </div>
        <div className="fc-journey">
          <span className="fc-line" />
          <small>{flight.duration} · {stops}</small>
        </div>
        <div className="fc-point">
          <strong>{flight.destination}</strong>
          <span>{formatDateTime(flight.arrivalTime)}</span>
        </div>
      </div>

      {/* Price */}
      <div className="fc-price">
        {discountClaimed ? (
          <>
            <span className="price-was">{displayMoney(basePrice, flight.currency, currency)}</span>
            <span className="price-now">{displayMoney(finalPrice, flight.currency, currency)}</span>
            <span className="discount-badge">-30%</span>
          </>
        ) : (
          <>
            <span className="price-now">{displayMoney(basePrice, flight.currency, currency)}</span>
            <span className="price-hint">Claim 30% OFF to save {displayMoney(basePrice * 0.3, flight.currency, currency)}</span>
          </>
        )}
        <button className="btn-select" onClick={() => onSelect(flight)}>
          {selected ? 'Selected ✓' : 'Select'}
        </button>
      </div>
    </article>
  );
};

export default FlightCard;
