/**
 * Duffel flight-data service — replaces the retired Amadeus Self-Service API.
 *
 *  • Sandbox: tokens starting with "duffel_test_" work instantly (free).
 *  • Live:    tokens starting with "duffel_live_" (after KYC on app.duffel.com).
 *
 * The rest of the app only calls searchFlightOffers() — it returns Duffel's
 * raw offers, and flightController maps them into our internal flight shape.
 */
const axios = require('axios');
const https = require('https');

const BASE_URL = (process.env.DUFFEL_BASE_URL || 'https://api.duffel.com').replace(/\/$/, '');
const API_KEY = (process.env.DUFFEL_API_KEY || '').trim();
const DUFFEL_VERSION = 'v2';

const hasCredentials = () => /^duffel_(test|live)_/.test(API_KEY);
const isTestMode = () => API_KEY.startsWith('duffel_test_');

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 25000,
  httpsAgent: new https.Agent({ family: 4, keepAlive: false }),
  headers: {
    'Duffel-Version': DUFFEL_VERSION,
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(hasCredentials() ? { Authorization: `Bearer ${API_KEY}` } : {})
  }
});

/**
 * Search live offers for ONE leg. Returns Duffel offer objects:
 *   offer.id · offer.total_amount · offer.total_currency
 *   offer.slices[0].segments[] (departing_at, arriving_at, marketing_carrier…)
 * Throws on HTTP errors so the caller can fall back to demo data.
 */
async function searchFlightOffers({ origin, destination, departureDate, adults = 1, cabin = 'economy' }) {
  if (!hasCredentials()) throw new Error('DUFFEL_API_KEY is not configured');

  const passengers = Array.from(
    { length: Math.min(9, Math.max(1, Number(adults) || 1)) },
    () => ({ type: 'adult' })
  );

  const res = await client.post('/air/offer_requests?return_offers=true', {
    data: {
      slices: [{ origin, destination, departure_date: departureDate }],
      passengers,
      cabin_class: cabin || 'economy'
    }
  });

  return (res.data && res.data.data && res.data.data.offers) || [];
}

module.exports = { hasCredentials, isTestMode, searchFlightOffers };
