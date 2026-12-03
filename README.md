# ✈️ Airpeace1 — Flight Search, Booking & 30% First-Time Discount

React (flyairpeace.com look) + Express API + **live Duffel flight data** (sandbox token installed) + **Paystack payments** (live keys installed — card, bank transfer or USSD; Stripe kept as an optional fallback).

Visitors search a route, optionally claim a one-time **30% discount**, see prices drop instantly,
sign in (or continue as a guest) and pay in Paystack's secure popup. The server re-verifies every payment before saving.

---

## 🚀 Run it locally

```bash
# Terminal 1 — API (Duffel sandbox is already wired; demo fares only if the key is missing)
cd airpeace1/server
npm install
npm start                 # http://localhost:5000

# Terminal 2 — frontend
cd airpeace1/client
npm install --legacy-peer-deps   # only needed once
NODE_OPTIONS=--openssl-legacy-provider npm start   # http://localhost:3000
```

> `NODE_OPTIONS=--openssl-legacy-provider` is required on Node 17+ because react-scripts 5
> uses an old webpack hash.
> It works with **no keys at all**: flights fall back to demo data and payments to demo mode.
> Add real keys to go live — see **[DEPLOYMENT.md](./DEPLOYMENT.md)**.

## 🔑 Where the keys go

| Key | File | Exposed to browser? |
|-----|------|---------------------|
| `DUFFEL_API_KEY` (`duffel_test_…` sandbox / `duffel_live_…` production) | `server/.env` | ❌ never |
| `PAYSTACK_SECRET_KEY` (`sk_live_…` / `sk_test_…`) | `server/.env` | ❌ never |
| `PAYSTACK_PUBLIC_KEY` (`pk_live_…` / `pk_test_…`) | `server/.env` (sent to the browser by the API) | ✅ safe (public by design) |
| `STRIPE_SECRET_KEY` (`sk_...`, optional fallback) | `server/.env` | ❌ never |
| `JWT_SECRET` (signs customer login tokens — already generated) | `server/.env` | ❌ never |
| `REACT_APP_API_URL` | `client/.env` | ✅ |

> ⚠️ **Paystack live keys need an activated business.** If `transaction/initialize`
> returns `disabled_merchant` ("Integration has been deactivated"), finish your
> business activation on dashboard.paystack.com (or email support@paystack.com)
> before cards can be charged. Test keys (`sk_test_…`/`pk_test_…`) work immediately.

Copy `.env.example` → `.env` in each folder (already prepared).

## 🎬 The flow

1. Land on the Airpeace-styled home page (hero, booking bar, promos, destinations).
2. Search a route → **live fares from Duffel** (real airline mix — e.g. BA on LOS↔LHR; falls back to demo data if the key is missing). Pick your **cabin** in the booking bar (Economy / Premium Economy / Business / First) — cabin-aware results are labelled with a gold cabin chip.
3. First visit → **Claim 30% OFF** in the header → banner turns green, prices drop instantly,
   and the claim persists in `localStorage`. The top bar has a **currency picker**
   (auto-detected from your country on the first visit): prices convert to NGN, USD, GBP,
   EUR, GHS, KES, ZAR or AED — checkout always shows the real charge currency.
4. **Select** a flight → Checkout shows **Sign In or Continue as Guest**:
   - **Sign In / Create Account** — real accounts (bcrypt-hashed passwords, 30-day token).
     The header link shows `Hi, {first name}` once signed in. A guest who claimed the
     30% discount **keeps it** when they sign up.
   - **Continue as Guest** — no account needed, just an email address.
5. Then the server calculates the fare (Naira charge amount included) and opens the **Paystack popup**
   (card / bank transfer / USSD) → the server verifies the payment with Paystack and
   saves the booking — prices are always re-checked server-side, never trusted from the browser.

---

## 🩺 Review of the two code bundles

Both bundles had the same bones; the second (Amadeus + Stripe) was the *better architecture*
but could not have run. Everything below is fixed here.

### Bugs that would have broken the app

| # | Severity | Bug | Fix in this version |
|---|----------|-----|---------------------|
| 1 | 🔴 | Client claimed discount at `/api/users/claim-discount`, server registered `/api/booking/claim-discount` → **404** | URLs aligned |
| 2 | 🔴 | Claim required a `flightId` the client never sent → **400** | Claim now uses a stable `userId`; `flightId` optional |
| 3 | 🔴 | Claim button route → server 404'd because `flightRoutes.js` only defined `/search` and **`GET /api/flights/search` had no implementation at all** | Search controller + mock fallback written |
| 4 | 🔴 | `Home.js` `useEffect` called `searchFlights` search with a **hardcoded past date** (`2024-12-20`) | Default is today + 14 days |
| 5 | 🔴 | Bundle 1: banner only changed after a manual page refresh (state never updated) | Home/App owns state; `onDiscountClaimed` flips it instantly |
| 6 | 🔴 | Bundle 1: 30% discount **never computed** anywhere — `finalPrice` came from nowhere | `finalPrice = price × 0.7`, in UI **and** server |
| 7 | 🔴 | **Amadeus auth was wrong**: `Authorization: Basic base64(key:secret)`. Amadeus uses OAuth2 — you must first POST to `/v1/security/oauth2/token` and use the returned `Bearer` token | `services/amadeusService.js` implements the token exchange with caching |
| 8 | 🔴 | Amadeus URL was `v1/shopping/flight-offers` with params `origin`/`destination` — the real API is **`v2`** with `originLocationCode`/`destinationLocationCode`/`departureDate`/`adults` | Correct v2 call |
| 9 | 🔴 | Flight mapping read `flight.flightNumber`, `flight.departure.iataCode` — those fields **don't exist**; real offers nest them in `itineraries[0].segments[]` → cards would render `undefined` | Proper segment mapping (+ duration, stops, cabin, seats) |
| 10 | 🔴 | **Payment never started**: `Checkout.confirmCardPayment(flight.clientSecret)` used a clientSecret that was never created | Step 1 added: server creates the PaymentIntent, step 2 confirms the card |
| 11 | 🔴 | `createPaymentIntent` trusted the **browser's price** — a user could edit `discountedPrice` in devtools and pay $0.01 | Amount is recalculated server-side from the cached fare, never trusted from the client |
| 12 | 🟠 | `client/package.json` imported `react-dom` and `@stripe/stripe-js` but **declared neither** → instant crash on install/start | Both declared (`@stripe/stripe-js` pinned to `^2.4.0` — `2.6.0` doesn't exist) |
| 13 | 🟠 | `require('stripe')(undefined)` crashes when no key is set | Pattern-validated lazy init; placeholder keys fall back to demo mode |
| 14 | 🟡 | No try/catch (async crash), duplicate `require` lines, two `<header>` elements, search fired on every keystroke, no CORS allowlist, no 404/error handlers | All cleaned up |

### Demo limitations (by design)

- Discount claims are stored in MongoDB (survive restarts) and are upgraded into the
  real account when a visitor signs up — a production build would also verify the
  claim e-mail server-side.
- The claim flag lives in `localStorage`, so it can be set from devtools. Production claims should be tied to a user account server-side.
- The Duffel token is a **sandbox** token: fares look real but are not bookable tickets yet. Complete KYC on duffel.com, swap in a `duffel_live_` key and restart to go live.

---

## 🗂 Structure

```
airpeace1/
├── DEPLOYMENT.md               # ← how to go live + where the keys go
├── server/
│   ├── controllers/
│   │   ├── flightController.js    # search + Duffel mapping + price cache
│   │   ├── bookingController.js   # payment intent (server-verified price) + claims
│   │   └── authController.js      # register / login / me (bcrypt + JWT)
│   ├── middleware/auth.js          # Bearer-token guard for /api/auth/me
│   ├── models/User.js              # visitor document — discount claim + account
│   ├── services/duffelService.js  # Duffel offer requests (replaced retired Amadeus)
│   ├── scripts/check-flights.js   # npm run check-flights — live connection test
│   ├── data/flights.js            # demo fallback data
│   ├── routes/                    # /api/flights, /api/booking, /api/auth
│   ├── .env                       # ← YOUR SECRET KEYS GO HERE
│   ├── .env.example
│   └── server.js
└── client/
    ├── .env                        # ← YOUR PUBLISHABLE KEY GOES HERE
    ├── .env.example
    ├── public/index.html
    └── src/
        ├── api.js                  # API URL, storage, auth + discount helpers
        ├── App.js                  # Home ⇄ Checkout routing, claim + auth state
        ├── pages/Home.js           # hero, booking bar, promo banner, results
        ├── pages/Checkout.js       # sign in / guest step → Paystack payment
        └── components/             # Header, SearchForm, FlightCard, Footer, AuthModal
```

## 📡 API

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/health` | Health check |
| GET | `/api/flights/search?origin=JFK&destination=LHR&departureDate=2026-10-25&adults=1&cabin=business` | Search fares (Duffel → demo fallback; `cabin` = economy \| premium_economy \| business \| first) |
| POST | `/api/auth/register` | Body `{ firstName, lastName, email, phone?, password, userId }` → token + user (upgrades the anonymous visitor, keeping their 30% claim) |
| POST | `/api/auth/login` | Body `{ email, password }` → token + user |
| GET | `/api/auth/me` | The signed-in customer (send `Authorization: Bearer <token>`) |
| POST | `/api/booking/claim-discount` | Body `{ userId }` — claims the 30% |
| GET | `/api/booking/claim-status?userId=...` | Claim state |
| POST | `/api/booking/create-payment-intent` | Body `{ flightId, userId }` → clientSecret + final price (Stripe fallback) |
| GET | `/api/booking/payment-config` | Which gateway is active + the Paystack **public** key (no secrets) |
| POST | `/api/booking/paystack/initialize` | Body `{ flightIds, userId, email }` → Paystack reference + kobo charge amount |
| POST | `/api/booking/paystack/verify` | Body `{ reference, userId, legs }` → verifies with Paystack, then saves the booking |

## 💳 Paystack test card

With test keys (`sk_test_…`/`pk_test_…`): `4084 0840 8408 4081` · CVV `408` · any future expiry · PIN `0000` · OTP `123456`.
Live keys charge real cards — the site opens Paystack's own popup, so card details are entered there, never on our page.
