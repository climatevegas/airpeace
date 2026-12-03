/**
 * Live flight-data connection test (Duffel).
 * Run after pasting your token into server/.env:   npm run check-flights
 */
require('dotenv').config();
const { searchFlightOffers, hasCredentials, isTestMode } = require('../services/duffelService');

(async () => {
  if (!hasCredentials()) {
    console.log('❌ DUFFEL_API_KEY is missing or malformed.');
    console.log('   It must start with "duffel_test_" (sandbox) or "duffel_live_" (production).');
    console.log('   Create a free sandbox key in ~30 seconds: https://app.duffel.com/join');
    process.exit(1);
  }

  const date = new Date();
  date.setDate(date.getDate() + 21);
  const departureDate = date.toISOString().slice(0, 10);

  console.log(
    `✈️  Testing Duffel (${isTestMode() ? 'sandbox' : 'LIVE'} mode): LOS → LHR on ${departureDate} …`
  );
  try {
    const offers = await searchFlightOffers({
      origin: 'LOS',
      destination: 'LHR',
      departureDate,
      adults: 1
    });

    if (offers && offers.length > 0) {
      const o = offers[0];
      const seg = o.slices[0].segments[0];
      const carrier = seg.marketing_carrier && seg.marketing_carrier.iata_code
        ? `${seg.marketing_carrier.iata_code} ${seg.marketing_carrier_flight_number}`
        : 'flight';
      console.log(
        `✅ Duffel CONNECTED — ${offers.length} live offer(s). First: ${o.total_amount} ${o.total_currency} (${carrier})`
      );
      console.log('   Your site will now show these live fares (demo data is only a fallback).');
    } else {
      console.log('⚠️  Connected, but 0 offers for this route/date. Try another date — the connection itself is fine.');
    }
  } catch (err) {
    const detail = err.response ? JSON.stringify(err.response.data).slice(0, 300) : err.message;
    console.log(`❌ Duffel call failed: ${detail}`);
    if (err.response && err.response.status === 401) {
      console.log('   → 401: the token is wrong or revoked. Copy it again from https://app.duffel.com.');
    } else if (err.response && err.response.status === 422) {
      console.log('   → 422: the request was rejected (check the route and date format YYYY-MM-DD).');
    } else {
      console.log('   → Check your internet connection and the token in server/.env.');
    }
    process.exit(1);
  }
})();
