const duffel = require('../services/duffelService');
const { queryFlights, getFlightById } = require('../data/flights');
const { searchLocalAirports } = require('../data/airports');

const DISCOUNT_RATE = 0.3; // 30% first-time discount

// Duffel cabin classes → labels shown in the UI
const CABIN_LABELS = { economy: 'Economy', premium_economy: 'Premium Economy', business: 'Business', first: 'First' };

// Flight prices are cached for 20 minutes so checkout can re-verify the real
// price server-side instead of trusting a number sent by the browser.
const priceCache = new Map();
const CACHE_TTL_MS = 20 * 60 * 1000;

const cachePrice = (id, basePrice, currency = 'USD') => {
  priceCache.set(id, {
    basePrice: Number(basePrice),
    currency: String(currency).toUpperCase(),
    expiresAt: Date.now() + CACHE_TTL_MS
  });
};

const getCachedPrice = (id) => {
  const entry = priceCache.get(id);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    priceCache.delete(id);
    return null;
  }
  return entry.basePrice;
};

/** The offer's own currency (GBP, USD, NGN…) — used for display + charging. */
const getCachedCurrency = (id) => {
  const entry = priceCache.get(id);
  if (!entry || entry.expiresAt < Date.now()) return null;
  return entry.currency || 'USD';
};

/** "PT7H45M" -> "7h 45m" */
const formatDuration = (iso) => {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?/.exec(iso || '');
  if (!m) return iso || '';
  const h = m[1] ? `${m[1]}h` : '';
  const min = m[2] ? ` ${m[2]}m` : '';
  return `${h}${min}`.trim();
};

/** Duffel airports can arrive as objects — tolerate plain codes too. */
const iata = (value) => (value && typeof value === 'object' ? value.iata_code : value) || '';

/**
 * Map ONE Duffel offer to our flight shape.
 * Offer layout: offer.slices[0].segments[] -> each has origin/destination,
 * departing_at/arriving_at, marketing_carrier + marketing_carrier_flight_number.
 */
const mapDuffelOffer = (offer, cabin = 'economy') => {
  const slice = offer.slices[0];
  const segments = slice.segments || [];
  const first = segments[0];
  const last = segments[segments.length - 1];
  const basePrice = Number(offer.total_amount);

  return {
    id: offer.id,
    flightNumber: `${iata(first.marketing_carrier)} ${first.marketing_carrier_flight_number || ''}`.trim(),
    airline: (first.marketing_carrier && first.marketing_carrier.name) || '',
    origin: iata(first.origin),
    destination: iata(last.destination),
    departureTime: first.departing_at,
    arrivalTime: last.arriving_at,
    duration: formatDuration(slice.duration),
    stops: Math.max(0, segments.length - 1),
    cabin: CABIN_LABELS[cabin] || 'Economy',
    seatsLeft: null, // Duffel doesn't expose remaining seat counts in offers
    currency: offer.total_currency || 'USD',
    basePrice,
    discountedPrice: Number((basePrice * (1 - DISCOUNT_RATE)).toFixed(2))
  };
};

/** Mock-data fallback (used when Duffel keys aren't configured or the API errors). */
const mapMockFlight = (flight, departureDate) => {
  cachePrice(flight.id, flight.price, 'USD');
  // Build ISO-ish datetimes so the UI's formatDateTime() renders them properly
  const isoDate = departureDate || '2026-10-25';
  return {
    id: flight.id,
    flightNumber: flight.flightNumber,
    origin: flight.origin,
    destination: flight.destination,
    departureTime: `${isoDate}T${flight.departureTime}`,
    arrivalTime: `${isoDate}T${flight.arrivalTime}`,
    duration: `${Math.floor(flight.durationMinutes / 60)}h ${flight.durationMinutes % 60}m`,
    stops: 0,
    cabin: flight.cabin,
    seatsLeft: flight.seatsLeft,
    currency: 'USD',
    basePrice: Number(flight.price),
    discountedPrice: Number((flight.price * (1 - DISCOUNT_RATE)).toFixed(2))
  };
};

/** Accept "LHR", "london", "London (LHR)" → "LHR" (city names via the directory). */
const resolveCode = (value) => {
  const raw = String(value || '').trim();
  const paren = raw.match(/\(([A-Za-z]{3})\)/);
  if (paren) return paren[1].toUpperCase();
  if (/^[A-Za-z]{3}$/.test(raw)) return raw.toUpperCase();
  const matches = searchLocalAirports(raw);
  const exactCity = matches.find((a) => a.city.toLowerCase() === raw.toLowerCase());
  if (exactCity) return exactCity.code;
  if (matches.length) return matches[0].code;
  return raw.toUpperCase().slice(0, 3);
};

/**
 * @desc    Airport autocomplete from the built-in directory (fast + offline)
 * @route   GET /api/flights/airports?q=lag
 * @access  Public
 */
const searchAirports = async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 1) return res.status(200).json({ airports: [] });

  // Duffel's airport list API doesn't support free-text search, so we serve
  // the built-in directory (it covers every airport this site flies to).
  return res.status(200).json({ airports: searchLocalAirports(q).slice(0, 8), source: 'local' });
};

/**
 * @desc    Search flights for a route (Duffel live offers, with mock fallback).
 *          Supports one-way AND round-trip: with tripType=return&returnDate=...
 *          the response contains `outbound` + `return` leg arrays instead of `flights`.
 * @route   GET /api/flights/search?origin=JFK&destination=LHR&departureDate=2026-10-25&adults=1&tripType=return&returnDate=2026-11-05
 * @access  Public
 */
const searchFlights = async (req, res) => {
  const origin = resolveCode(req.query.origin);
  const destination = resolveCode(req.query.destination);
  const departureDate = req.query.departureDate;
  const adults = Math.min(9, Math.max(1, parseInt(req.query.adults, 10) || 1));
  const tripType = req.query.tripType === 'return' ? 'return' : 'one-way';
  const returnDate = tripType === 'return' ? req.query.returnDate : null;
  const cabinKey = String(req.query.cabin || 'economy').toLowerCase();
  const cabinClass = CABIN_LABELS[cabinKey] ? cabinKey : 'economy';

  if (!origin || !destination || !departureDate) {
    return res.status(400).json({ message: 'Please provide origin, destination, and departure date.' });
  }
  if (origin === destination) {
    return res.status(400).json({ message: 'Origin and destination must be different airports.' });
  }
  if (tripType === 'return' && !returnDate) {
    return res.status(400).json({ message: 'Please choose a return date for a round trip.' });
  }
  if (returnDate && returnDate < departureDate) {
    return res.status(400).json({ message: 'Return date cannot be before the departure date.' });
  }

  const searchParams = { origin, destination, departureDate, adults, cabin: cabinClass };

  // One leg: Duffel first, mock fallback. Returns { flights, source }
  const searchLeg = async (params) => {
    if (duffel.hasCredentials()) {
      try {
        const offers = await duffel.searchFlightOffers(params);
        if (offers && offers.length) {
          return {
            flights: offers.map((offer) => {
              const mapped = mapDuffelOffer(offer, params.cabin);
              cachePrice(mapped.id, mapped.basePrice, mapped.currency);
              return mapped;
            }),
            source: 'duffel'
          };
        }
      } catch (error) {
        console.error(
          'Duffel search failed:',
          error.response ? JSON.stringify(error.response.data).slice(0, 300) : error.message
        );
      }
    }
    return {
      flights: queryFlights(params).map((f) => mapMockFlight(f, params.departureDate)),
      source: 'mock'
    };
  };

  // ---- One-way (unchanged response shape) ----
  if (tripType === 'one-way') {
    const { flights, source } = await searchLeg(searchParams);
    return res.status(200).json({
      message: 'Flights found! Enjoy 30% OFF!',
      source,
      tripType,
      count: flights.length,
      flights
    });
  }

  // ---- Round trip: outbound + return legs (searched in parallel) ----
  const [outbound, returnLegs] = await Promise.all([
    searchLeg(searchParams),
    searchLeg({
      origin: destination,
      destination: origin,
      departureDate: returnDate,
      adults,
      cabin: cabinClass
    })
  ]);
  const source = outbound.source === 'duffel' || returnLegs.source === 'duffel' ? 'duffel' : 'mock';

  return res.status(200).json({
    message: 'Round-trip flights found! Enjoy 30% OFF!',
    source,
    tripType,
    returnDate,
    count: outbound.flights.length + returnLegs.flights.length,
    outbound: outbound.flights,
    return: returnLegs.flights
  });
};

module.exports = {
  searchFlights,
  searchAirports,
  getCachedPrice,
  getCachedCurrency,
  getFlightById,
  cachePrice,
  DISCOUNT_RATE
};
