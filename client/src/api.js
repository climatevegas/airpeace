// Single source of truth for the API URL and the local-storage helpers.
// Set REACT_APP_API_URL in client/.env to point at a deployed backend.
export const API_BASE =
  process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// 30% first-time discount — mirrored from the server (DISCOUNT_RATE).
export const DISCOUNT_RATE = 0.3;

const DISCOUNT_KEY = 'airpeace_discount_claimed';
const USER_KEY = 'airpeace_user_id';

/** Has this browser already claimed the 30% discount? (localStorage only — not server-verified) */
export const hasClaimedDiscount = () =>
  localStorage.getItem(DISCOUNT_KEY) === 'true';

/** Persist the claim so it survives page reloads. */
export const setClaimedDiscount = () => {
  localStorage.setItem(DISCOUNT_KEY, 'true');
  return true;
};

/** Fetch the server-verified discount claim status for this browser's userId. */
export const fetchClaimStatus = async (userId) => {
  try {
    const res = await apiFetch(`${API_BASE}/booking/claim-status?userId=${encodeURIComponent(userId)}`);
    if (!res.ok) return { claimed: false, source: 'local' };
    const data = await res.json();
    return { claimed: Boolean(data.claimed), source: data.user ? 'server' : 'local' };
  } catch {
    return { claimed: hasClaimedDiscount(), source: 'local' };
  }
};

/**
 * A stable anonymous ID per browser — remembers the 30% discount claim and
 * links bookings even before the visitor creates an account. Signing up
 * upgrades this same ID into a real account (nothing is lost).
 */
export const getUserId = () => {
  let id = localStorage.getItem(USER_KEY);
  if (!id) {
    id = `user_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(USER_KEY, id);
  }
  return id;
};

// ---------------------------------------------------------------------------
// CSRF + Auth — tokens live in HttpOnly cookies set by the server.
// We read the csrf_token cookie and send it as X-CSRF-Token header on
// state-changing requests. All requests include credentials (cookies).
// ---------------------------------------------------------------------------

/** Read the csrf_token cookie value. */
export const getCsrfToken = () => {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|; )\s*csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
};

/** Read the auth token cookie value. */
export const getAuthToken = () => {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|; )\s*token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
};

/**
 * Fetch wrapper that automatically includes credentials (cookies) and
 * the CSRF token on state-changing methods.
 */
export const apiFetch = async (input, options = {}) => {
  const method = (options.method || 'GET').toUpperCase();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  // Add CSRF token on state-changing requests
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const csrf = getCsrfToken();
    if (csrf) headers['X-CSRF-Token'] = csrf;
  }

  const res = await fetch(input, {
    credentials: 'include', // sends HttpOnly cookies
    ...options,
    headers,
  });
  return res;
};

/** Sign out — calls the server to clear the HttpOnly cookie. */
export const clearAuth = async () => {
  try {
    await apiFetch(`${API_BASE}/auth/logout`, { method: 'POST' });
  } catch {
    /* ignore */
  }
};

/** Default departure date = 2 weeks from today (avoids stale hardcoded dates). */
export const formatDefaultDate = () => {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 10);
};

/** Format an ISO-ish datetime string: "2026-10-25T19:45" -> "25 Oct, 19:45" */
export const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
};

/** Format a price with its real currency (Duffel returns GBP/USD/NGN…). */
export const formatMoney = (amount, currency = 'USD') => {
  const num = Number(amount || 0);
  const symbols = { USD: '$', GBP: '£', EUR: '€', NGN: '₦', GHS: 'GH₵', KES: 'KSh', ZAR: 'R', AED: 'AED ' };
  const symbol = symbols[String(currency).toUpperCase()] || `${String(currency).toUpperCase()} `;
  return `${symbol}${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
};

// ---------------------------------------------------------------------------
// Display currency — prices are shown in the shopper's currency using
// indicative FX (units per 1 USD). The card is always charged the flight's
// real currency (e.g. GBP for Duffel offers); checkout shows that exact amount.
// ---------------------------------------------------------------------------
const CURRENCY_KEY = 'airpeace_currency';

export const CURRENCIES = ['USD', 'GBP', 'EUR', 'NGN', 'GHS', 'KES', 'ZAR', 'AED'];

const PER_USD = { USD: 1, GBP: 0.79, EUR: 0.92, NGN: 1530, GHS: 15.6, KES: 129, ZAR: 18.4, AED: 3.67 };

/** Auto-detect from timezone, then browser language region (fallback: USD). */
export const detectCurrency = () => {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const byZone = {
      'Africa/Lagos': 'NGN', 'Africa/Accra': 'GHS', 'Africa/Nairobi': 'KES',
      'Africa/Johannesburg': 'ZAR', 'Europe/London': 'GBP', 'Asia/Dubai': 'AED'
    };
    if (byZone[tz]) return byZone[tz];
    if (tz.startsWith('Europe/')) return 'EUR';
    if (tz.startsWith('America/') || tz.startsWith('Pacific/') || tz.startsWith('Asia/')) return 'USD';
  } catch { /* fall through */ }
  const region = String(navigator.language || '').split('-')[1];
  const byRegion = { NG: 'NGN', GB: 'GBP', GH: 'GHS', KE: 'KES', ZA: 'ZAR', AE: 'AED', US: 'USD' };
  if (byRegion[region]) return byRegion[region];
  if (['DE', 'FR', 'ES', 'IT', 'NL', 'PT', 'IE'].includes(region)) return 'EUR';
  return 'USD';
};

/** Remembered choice, or auto-detected on the first visit. */
export const getPreferredCurrency = () => {
  const saved = localStorage.getItem(CURRENCY_KEY);
  return saved && CURRENCIES.includes(saved) ? saved : detectCurrency();
};

export const setPreferredCurrency = (code) => {
  if (CURRENCIES.includes(code)) localStorage.setItem(CURRENCY_KEY, code);
  return code;
};

/** Convert between supported currencies at the indicative rate. */
export const convert = (amount, from, to) => {
  const a = Number(amount) || 0;
  const f = String(from || 'USD').toUpperCase();
  const t = String(to || 'USD').toUpperCase();
  if (f === t || !PER_USD[f] || !PER_USD[t]) return a;
  return (a / PER_USD[f]) * PER_USD[t];
};

/** Price in the shopper's currency ("≈" when converted from the real one). */
export const displayMoney = (amount, srcCurrency, toCurrency) => {
  const src = String(srcCurrency || 'USD').toUpperCase();
  const to = String(toCurrency || getPreferredCurrency()).toUpperCase();
  if (src === to) return formatMoney(amount, src);
  return `≈ ${formatMoney(convert(amount, src, to), to)}`;
};
