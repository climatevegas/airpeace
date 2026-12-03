/**
 * Paystack payment gateway (server side only).
 *
 * - The secret key (sk_live_… / sk_test_…) NEVER leaves this file — the
 *   browser only ever sees the public key plus a server-made reference.
 * - Duffel fares can be in GBP / EUR / USD…, but a Nigerian Paystack account
 *   charges in Naira — toNgn() converts with the SAME indicative rates the
 *   website displays (units per 1 USD), then toKobo() turns Naira into kobo.
 * - initialize() starts a transaction, verify() confirms one with Paystack.
 *   A booking is only saved when verify() says "success" AND the paid amount
 *   matches the server-side fare total.
 */
const rawSecret = (process.env.PAYSTACK_SECRET_KEY || '').trim();
const publicKey = (process.env.PAYSTACK_PUBLIC_KEY || '').trim();
const baseUrl = process.env.PAYSTACK_BASE_URL || 'https://api.paystack.co';

// A real key looks like sk_test_xxx / sk_live_xxx (placeholders don't match)
const hasPaystackKey = /^sk_(test|live)_[A-Za-z0-9]{8,}$/.test(rawSecret);
const isLive = rawSecret.startsWith('sk_live_');

// Indicative FX — units per 1 USD (mirrors the client's rate table)
const PER_USD = { USD: 1, GBP: 0.79, EUR: 0.92, NGN: 1530, GHS: 15.6, KES: 129, ZAR: 18.4, AED: 3.67 };

/** Convert a fare in any supported currency to Naira. */
const toNgn = (amount, currency) => {
  const value = Number(amount) || 0;
  const code = String(currency || 'USD').toUpperCase();
  if (code === 'NGN') return value;
  if (!PER_USD[code]) return value; // unknown currency → assume it's already NGN
  return (value / PER_USD[code]) * PER_USD.NGN;
};

/** Fare → the exact kobo amount Paystack will charge (₦1 = 100 kobo). */
const toKobo = (amount, currency) => Math.round(toNgn(amount, currency) * 100);

/** One HTTPS call to Paystack with a timeout and friendly error messages. */
async function request(endpoint, { method = 'GET', body } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method,
      headers: {
        Authorization: `Bearer ${rawSecret}`,
        'Content-Type': 'application/json'
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.status === false) {
      // Log Paystack's raw reply so server logs always show the true reason
      console.error(
        `Paystack ${endpoint}: ${data.message || `HTTP ${res.status}`}${data.code ? ` [${data.code}]` : ''}`
      );
      let message = data.message || `Paystack error (HTTP ${res.status})`;
      if (data.code === 'disabled_merchant' || /has been deactivated/i.test(message)) {
        // The key is valid, but the Paystack business itself can't take money yet
        message =
          'Your Paystack account is not activated for live payments yet. Fix: log in to dashboard.paystack.com and complete your business activation, or email support@paystack.com — or use TEST keys (sk_test_…/pk_test_…).';
      } else if (res.status === 401) {
        message = 'Paystack rejected the secret key — check PAYSTACK_SECRET_KEY in server/.env.';
      }
      const error = new Error(message);
      error.status = res.status >= 500 ? 502 : 400;
      throw error;
    }
    return data.data;
  } catch (error) {
    if (error.name === 'AbortError') {
      const timeout = new Error('The payment provider timed out — please try again.');
      timeout.status = 504;
      throw timeout;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Start a transaction. amountKobo is the amount in kobo that will be charged.
 * Returns Paystack's data: { reference, access_code, authorization_url, … }.
 */
const initialize = ({ email, amountKobo, reference, metadata }) =>
  request('/transaction/initialize', {
    method: 'POST',
    body: {
      email,
      amount: amountKobo,
      reference,
      currency: 'NGN',
      metadata,
      channels: ['card', 'bank', 'ussd', 'bank_transfer']
    }
  });

/** Confirm a transaction. status === 'success' means the money was taken. */
const verify = (reference) => request(`/transaction/verify/${encodeURIComponent(reference)}`);

module.exports = { hasPaystackKey, isLive, publicKey, toNgn, toKobo, initialize, verify };
