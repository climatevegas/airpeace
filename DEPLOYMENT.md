# 🚀 Going Live — Deployment Guide

This app has **two parts**, and they deploy separately:

| Part | What it is | Where it must run |
|------|-----------|-------------------|
| **API** (`server/`) | Node/Express + Amadeus + Stripe **secret keys** | A Node host (Render, Railway, Fly.io, VPS, or cPanel Node app) |
| **Frontend** (`client/` → `build/`) | Static HTML/JS/CSS | Anywhere static files are served (Netlify, Vercel, cPanel `public_html`, S3) |

---

## 🔑 Step 1 — Where the API keys go

### 1. Flight search (Amadeus)

1. Sign up at <https://developers.amadeus.com> → **My Self-Service Workspace** → create an App.
2. You get a **Client ID** and **Client Secret** (these are *not* API-key + secret pairs — both go in the token exchange).
3. Open `server/.env` and fill in:

```env
AMADEUS_API_KEY=your_client_id_here        # ← Amadeus "Client ID"
AMADEUS_SECRET_KEY=your_client_secret_here # ← Amadeus "Client Secret"
```

> ⚠️ **Test vs Live:** the default `AMADEUS_BASE_URL` is `https://test.api.amadeus.com`, which returns **synthetic (fake) fares**. Real, bookable inventory requires requesting **Production** access from Amadeus (they review use cases — apply early, it can take days). Once approved, add:
> ```env
> AMADEUS_BASE_URL=https://api.amadeus.com
> ```
> Until then the site automatically falls back to demo fares and still works.

### 2. Payments (Stripe)

1. Dashboard → <https://dashboard.stripe.com/apikeys>.
2. **Server (never exposed to the browser)** — `server/.env`:
   ```env
   STRIPE_SECRET_KEY=sk_test_...   # testing
   # STRIPE_SECRET_KEY=sk_live_... # ⚠️ REAL MONEY — only when you're ready
   ```
3. **Frontend (safe to expose)** — `client/.env`:
   ```env
   REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_test_...   # the matching pk_ key
   ```

Rules:
- `sk_` keys live **only** in `server/.env` (the browser must never see them).
- `pk_` keys are **designed** to be public — they ship inside the JS bundle.
- Keep `test` vs `live` matched (test secret + test publishable, live + live).
- `.env` files are git-ignored. **Never commit them.**

---

## Step 2 — Deploy the API (Render example)

1. Push the `airpeace1` folder to GitHub.
2. [render.com](https://render.com) → **New +** → **Web Service** → pick the repo.
3. Settings:
   - **Root directory:** `airpeace1/server`
   - **Build command:** `npm install`
   - **Start command:** `npm start`
4. Add **Environment Variables** (from `server/.env`):
   - `AMADEUS_API_KEY`, `AMADEUS_SECRET_KEY`
   - `STRIPE_SECRET_KEY`
   - `ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com`
5. Deploy → you get `https://your-api.onrender.com`. Test it:
   ```bash
   curl https://your-api.onrender.com/api/health
   ```

> Railway / Fly.io / VPS work the same way — the only differences are the hosting UI and start command (`node server.js`).

---

## Step 3 — Deploy the frontend (Netlify/Vercel example)

You must build the client **with the live API URL baked in**:

```bash
cd airpeace1/client
# point the frontend at your deployed API (no trailing slash)
echo "REACT_APP_API_URL=https://your-api.onrender.com/api" > .env.local
# stripe publishable key
echo "REACT_APP_STRIPE_PUBLISHABLE_KEY=pk_live_..." >> .env.local

npm run build     # → produces the build/ folder
```

Then:

- **Netlify:** drag the `client/build` folder onto <https://app.netlify.com/drop>, *or* connect the repo with build command `npm run build` and publish directory `client/build`.
- **Vercel:** `npx vercel --prod` from `airpeace1/client` (output dir `build`).
- **Your existing cPanel host** (if it only serves static files): zip `client/build/*` and upload to `public_html` via **File Manager → Upload**, then extract. (If cPanel has **Setup Node.js App**, you can host the API there too.)

Add your domain in the host's **Domain / DNS** settings and enable **HTTPS** (Let's Encrypt — Netlify/Vercel do it automatically).

> ⚠️ Stripe requires **HTTPS** for card entry. `http://` sites cannot take card payments.

---

## Step 4 — Final checklist

- [ ] `https://yourdomain.com` loads the Airpeace home page
- [ ] Search returns fares (live Amadeus ones once production access is approved)
- [ ] **Claim 30% OFF** works and prices drop immediately
- [ ] A test booking (`4242 4242 4242 4242`, any future date/CVC) completes and shows the confirmation page
- [ ] Stripe Dashboard → **Payments** shows the test charge
- [ ] Swap `sk_test_`/`pk_test_` → `sk_live_`/`pk_live_` and rebuild when ready for real customers

---

## Common issues

| Symptom | Cause / fix |
|---------|-------------|
| "Could not connect to the flight service" | API URL wrong in `client/.env.local`, or API not running. Check `REACT_APP_API_URL` and rebuild. |
| CORS error in console | Add your site's origin to `ALLOWED_ORIGINS` on the API and restart it. |
| "No valid STRIPE_SECRET_KEY — DEMO mode" | Placeholder key in `server/.env`. Add the real `sk_...` key. |
| Card form won't submit | Missing/placeholder `pk_` key, or the page is served over `http://` instead of `https://`. |
| Fares look fake/synthetic | Still on the Amadeus **test** environment. Apply for production access and set `AMADEUS_BASE_URL`. |
| Prices don't drop after claiming | Restart your API — claims are stored in memory and reset on restart (see `README.md`). |
