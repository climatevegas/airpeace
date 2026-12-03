import React, { useState, useEffect } from 'react';
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import {
  API_BASE,
  getUserId,
  formatDateTime,
  formatMoney,
  displayMoney,
  convert,
  apiFetch,
} from '../api';

/**
 * Checkout flow:
 *   Step 1 — sign in or continue as a guest (skipped for signed-in visitors).
 *   Step 2 — the gateway is decided by the SERVER (/booking/payment-config):
 *     • paystack : initialize → Paystack popup (card / bank / USSD) → verify → save
 *     • stripe   : PaymentIntent → confirmCardPayment → save the booking
 *     • demo     : no keys configured — clicking Pay simulates a booking
 *
 * Supports one-way (a single flight) and round trips (outbound + return legs,
 * priced as two one-way tickets). The server always re-verifies the amount
 * before saving, so a price edited in the browser can never reduce the charge.
 */
const Checkout = ({ selection, onBack, displayCurrency, user, onSignIn, onSignOut }) => {
  const stripe = useStripe();
  const elements = useElements();

  const isReturn = selection?.tripType === 'return';
  const legs = isReturn
    ? [selection.outbound, selection.return].filter(Boolean)
    : [selection];

  const [mode, setMode] = useState(''); // '' (loading) | paystack | stripe | demo
  const [intents, setIntents] = useState({}); // { [flightId]: intent } — Stripe mode only
  const [status, setStatus] = useState('creating'); // creating | ready | paying | success | error
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState(() => localStorage.getItem('airpeace_email') || '');
  const [paystackDiscountApplied, setPaystackDiscountApplied] = useState(false); // server-verified
  // Checkout step 1: sign in or continue as guest (skipped when already signed in)
  const [step, setStep] = useState(user ? 'details' : 'auth'); // auth | details
  const [paid, setPaid] = useState(null); // { total, currency, email, chargeAmount?, chargeCurrency? }

  // Signing in — from this step or the header — opens the payment form
  useEffect(() => {
    if (user) setStep('details');
  }, [user]);

  // Live offers can come back in different currencies (Duffel) — show the real one
  const currency = intents[legs[0]?.id]?.currency || legs[0]?.currency || 'USD';
  const money = (amount, cur) => formatMoney(amount, cur || currency);

  // Step 1 — ask the server which gateway to use (Stripe intents get created now too)
  const legsKey = legs.map((flight) => flight.id).join(',');
  useEffect(() => {
    let alive = true;
    const currentLegs = selection?.tripType === 'return'
      ? [selection.outbound, selection.return].filter(Boolean)
      : [selection];

    setStatus('creating');
    apiFetch(`${API_BASE}/booking/payment-config`, {
      method: 'GET',
    })
      .then(async (res) => {
        if (!alive) return null;
        if (!res.ok) throw new Error('Failed to load payment config');
        const data = await res.json();

        if (data.paystack?.enabled) {
          // Paystack opens its own secure popup when Pay is clicked
          setMode('paystack');
          setStatus('ready');
          return null;
        }

        setMode(data.stripe?.enabled ? 'stripe' : 'demo');
        return Promise.all(
          currentLegs.map((flight) =>
            apiFetch(`${API_BASE}/booking/create-payment-intent`, {
              method: 'POST',
              body: JSON.stringify({
                flightId: flight.id,
                userId: getUserId()
              }),
            }).then(async (res) => {
              if (!res.ok) throw new Error('Failed to create payment intent');
              const intent = await res.json();
              return [flight.id, intent];
            })
          )
        );
      })
      .then((entries) => {
        if (!alive || !entries) return;
        setIntents(Object.fromEntries(entries));
        setStatus('ready');
      })
      .catch((err) => {
        if (!alive) return;
        setStatus('error');
        setMessage(err.message || 'Could not start the payment. Please try again.');
      });

    return () => {
      alive = false;
    };
  }, [legsKey]); // re-run only when the chosen flight(s) change

  // Total across all legs — Paystack totals are re-confirmed by the server
  const legTotal = (flight) =>
    Number(intents[flight.id]?.finalPrice ?? flight.discountedPrice ?? flight.basePrice);
  const total = legs.reduce((sum, f) => sum + legTotal(f), 0);
  const allDemo = mode === 'demo';
  const discountApplied =
    Boolean(intents[legs[0]?.id]?.discountApplied) || (mode === 'paystack' && paystackDiscountApplied);
  // Signed-in customers pay with their account email; guests type one
  const effectiveEmail = user ? String(user.email || '') : email;
  const emailValid = /^\S+@\S+\.\S+$/.test(effectiveEmail.trim());

  /**
   * Save a Stripe/demo booking in OUR MongoDB (via the API).
   * The server re-verifies every Stripe PaymentIntent before storing, so a
   * booking can't be faked from the browser. Failures never block the
   * success screen — the payment already went through.
   */
  const recordBooking = async (paymentIntentIds) => {
    try {
      const res = await apiFetch(`${API_BASE}/booking/confirm`, {
        method: 'POST',
        body: JSON.stringify({
          userId: getUserId(),
          demo: allDemo,
          legs: legs.map((flight, i) => ({
            flightId: flight.id,
            flightNumber: flight.flightNumber,
            origin: flight.origin,
            destination: flight.destination,
            departureTime: flight.departureTime,
            amount: legTotal(flight),
            paymentIntentId: paymentIntentIds[i] || ''
          }))
        })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Could not save booking');
      }
    } catch (err) {
      console.error('Could not save the booking:', err.message);
    }
  };

  // Step 2 (Paystack) — the server starts the transaction, then Paystack's
  // popup collects the card/bank details and returns the paid reference.
  const handlePaystack = async () => {
    if (!emailValid) {
      setMessage('Please enter a valid email address — your receipt and e-ticket go there.');
      return;
    }

    setStatus('paying');
    setMessage('');

    try {
      const res = await apiFetch(`${API_BASE}/booking/paystack/initialize`, {
        method: 'POST',
        body: JSON.stringify({
          flightIds: legs.map((flight) => flight.id),
          userId: getUserId(),
          email: effectiveEmail.trim()
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Could not start Paystack payment');
      }

      const tx = await res.json();

      // Trust the server's discount flag — never the browser's localStorage.
      setPaystackDiscountApplied(Boolean(tx.discountApplied));

      if (typeof window.PaystackPop === 'undefined') {
        throw new Error('The Paystack payment window could not load — check your connection and try again.');
      }

      const handler = window.PaystackPop.setup({
        key: tx.publicKey,
        email: effectiveEmail.trim(),
        amount: tx.chargeAmount, // kobo — the server already converted the fare
        currency: tx.chargeCurrency || 'NGN',
        ref: tx.reference,
        callback: (response) => confirmPaystack(response.reference, tx),
        onClose: () => {
          setStatus('ready');
          setMessage('The payment window was closed before the payment was completed.');
        }
      });
      handler.openIframe();
    } catch (err) {
      setStatus('ready');
      setMessage(err.message || 'Could not start the Paystack payment.');
    }
  };

  // Step 3 (Paystack) — the server verifies with Paystack (re-checking the
  // amount), then saves the booking. Only then do we show the success screen.
  const confirmPaystack = async (reference, tx) => {
    try {
      setStatus('paying');
      setMessage('');

      const res = await apiFetch(`${API_BASE}/booking/paystack/verify`, {
        method: 'POST',
        body: JSON.stringify({
          reference,
          userId: getUserId(),
          legs: legs.map((flight) => ({
            flightId: flight.id,
            flightNumber: flight.flightNumber,
            origin: flight.origin,
            destination: flight.destination,
            departureTime: flight.departureTime
          }))
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Payment verification failed');
      }

      const data = await res.json();

      const booking = data.booking;
      localStorage.setItem('airpeace_email', effectiveEmail.trim());
      setPaid({
        total: booking.totalAmount,
        currency: booking.currency,
        email: effectiveEmail.trim(),
        chargeAmount: tx?.chargeAmount,
        chargeCurrency: tx?.chargeCurrency
      });
      setStatus('success');
    } catch (err) {
      setStatus('ready');
      setMessage(
        err.message ||
          `We could not confirm the payment. If money left your account, contact support with reference ${reference}.`
      );
    }
  };

  // Step 2 (Stripe/demo) — confirm the card payment (or simulate in demo mode)
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (mode === 'paystack') {
      await handlePaystack();
      return;
    }

    if (!intents || legs.length === 0) return;

    // Server has no payment keys → simulate a successful booking
    if (allDemo) {
      await recordBooking([]);
      setStatus('success');
      return;
    }

    if (!stripe || !elements) return;

    setStatus('paying');
    setMessage('');

    try {
      const cardElement = elements.getElement(CardElement);
      const paymentIntentIds = [];

      for (const flight of legs) {
        const intent = intents[flight.id];
        if (!intent || intent.demo) continue;

        const { paymentIntent, error } = await stripe.confirmCardPayment(intent.clientSecret, {
          payment_method: {
            card: cardElement,
            billing_details: { name: (user && user.fullName) || 'Jane Doe' }
          }
        });

        if (error) {
          setMessage('❌ Payment Failed: ' + error.message);
          setStatus('ready');
          return;
        }
        if (!paymentIntent || paymentIntent.status !== 'succeeded') {
          setMessage('❌ Payment could not be completed. Please try again.');
          setStatus('ready');
          return;
        }

        paymentIntentIds.push(paymentIntent.id);
      }

      // Payment succeeded → save the booking in our database
      await recordBooking(paymentIntentIds);
      setStatus('success');
    } catch (e) {
      setMessage('An unexpected error occurred during payment.');
      setStatus('ready');
    }
  };

  if (status === 'success') {
    const paidTotal = paid ? paid.total : total;
    const paidCurrency = paid ? paid.currency : currency;
    const chargeDiffers =
      paid?.chargeCurrency &&
      String(paid.chargeCurrency).toUpperCase() !== String(paidCurrency).toUpperCase();

    return (
      <div className="checkout-success">
        <div className="success-icon">✓</div>
        <h1>Booking Confirmed!</h1>
        <p className="trip-badge">{isReturn ? 'Round trip' : 'One way'}</p>

        {isReturn ? (
          legs.map((flight, i) => (
            <p key={flight.id} className="success-leg">
              <strong>{i === 0 ? 'Outbound' : 'Return'}:</strong> {flight.flightNumber} ·{' '}
              {flight.origin} → {flight.destination} · {formatDateTime(flight.departureTime)}
            </p>
          ))
        ) : (
          <p>
            {selection.flightNumber} · {selection.origin} → {selection.destination} · {formatDateTime(selection.departureTime)}
          </p>
        )}

        <p className="success-price">
          Paid <strong>{money(paidTotal, paidCurrency)}</strong>
          {chargeDiffers && (
            <span className="muted small">
              {' '}
              — charged {formatMoney(paid.chargeAmount / 100, paid.chargeCurrency)} ({paid.chargeCurrency}) via
              Paystack
            </span>
          )}
          {!paid?.chargeCurrency && displayCurrency && displayCurrency !== currency && (
            <span className="muted small"> (≈ {displayMoney(total, currency, displayCurrency)} in {displayCurrency})</span>
          )}
        </p>
        {paid?.email && (
          <p className="muted small">
            A receipt was sent to <strong>{paid.email}</strong>.
          </p>
        )}
        {allDemo && (
          <p className="muted">Demo mode — no payment keys on the server, so no real charge was made.</p>
        )}
        <button className="btn-search" onClick={onBack}>Book another flight</button>
      </div>
    );
  }

  const LegSummary = ({ flight, title }) => (
    <div className="summary-flight">
      <span className="summary-plane">✈</span>
      <div>
        <strong>{title ? `${title} · ${flight.flightNumber}` : flight.flightNumber}</strong>
        <p>
          {flight.origin} → {flight.destination}
        </p>
        <p className="muted">
          {formatDateTime(flight.departureTime)} → {formatDateTime(flight.arrivalTime)}
        </p>
      </div>
    </div>
  );

  return (
    <div className="checkout-grid">
      {/* Left: booking summary */}
      <section className="checkout-summary">
        <button className="back-link" onClick={onBack}>← Back to results</button>

        <h1>Secure Checkout</h1>
        <p className="muted">
          {mode === 'paystack'
            ? 'Your booking is protected by Paystack.'
            : 'Your booking is protected by Stripe.'}
        </p>

        {isReturn ? (
          legs.map((flight, i) => (
            <LegSummary key={flight.id} flight={flight} title={i === 0 ? 'Outbound' : 'Return'} />
          ))
        ) : (
          <LegSummary flight={selection} />
        )}

        <dl className="price-breakdown">
          {legs.map((flight) => (
            <div key={flight.id}>
              <dt>{legs.length > 1 ? (flight === legs[0] ? 'Outbound ticket' : 'Return ticket') : 'Ticket price'}</dt>
              <dd>{money(legTotal(flight), intents[flight.id]?.currency || flight.currency)}</dd>
            </div>
          ))}
          {discountApplied && (
            <div className="discount-line">
              <dt>First-time discount (30%)</dt>
              <dd>
                −
                {money(
                  legs.reduce(
                    (s, f) => s + (Number(intents[f.id]?.basePrice || f.basePrice || 0) - legTotal(f)),
                    0
                  )
                )}
              </dd>
            </div>
          )}
          <div className="total-line">
            <dt>Total</dt>
            <dd data-testid="final-price">{money(total)}</dd>
          </div>
        </dl>

        {mode === 'paystack' && (
          <p className="muted small">
            {String(currency).toUpperCase() === 'NGN'
              ? `You will be charged ${money(total, 'NGN')} (NGN) securely via Paystack.`
              : `≈ ${formatMoney(convert(total, currency, 'NGN'), 'NGN')} in NGN — Paystack charges Naira at today's rate; the exact amount is set by our server before the payment window opens.`}
          </p>
        )}
        {mode !== 'paystack' && displayCurrency && displayCurrency !== currency && (
          <p className="muted small">
            ≈ {displayMoney(total, currency, displayCurrency)} in {displayCurrency} at today&apos;s indicative rate —
            your card is charged {money(total)} ({currency}).
          </p>
        )}

        {status === 'creating' && <p className="muted">Preparing your secure payment…</p>}
        {status === 'error' && <p className="error-message">{message}</p>}
      </section>

      {/* Right: step 1 = sign in / guest, step 2 = the payment form */}
      <section className="checkout-form-wrap">
        {step === 'auth' ? (
          <>
            <h2>👤 Sign In or Continue as Guest</h2>
            <p className="muted small">
              Sign in to check out faster — or continue as a guest. You only need an email address to book.
            </p>
            <button type="button" className="btn-pay" onClick={onSignIn}>
              SIGN IN
            </button>
            <button type="button" className="btn-outline" onClick={() => setStep('details')}>
              CONTINUE AS GUEST
            </button>
            <p className="muted small" style={{ marginTop: 12 }}>
              New to Airpeace? Click <strong>Sign In</strong> — you can create an account in under a minute.
            </p>
          </>
        ) : (
        <form className="checkout-form" onSubmit={handleSubmit}>
          {user ? (
            <p className="auth-badge">
              ✓ Signed in as {user.fullName || user.email}
              <button
                type="button"
                className="linklike"
                onClick={() => {
                  setStep('auth');
                  if (onSignOut) onSignOut();
                }}
              >
                switch
              </button>
            </p>
          ) : (
            <button type="button" className="linklike back-auth" onClick={() => setStep('auth')}>
              ← Sign in instead
            </button>
          )}

          {mode === 'paystack' ? (
            <>
              <h2>💳 Payment</h2>
              <p className="muted small">Card, bank transfer or USSD — handled in Paystack&apos;s secure window.</p>

              {!user && (
                <>
                  <label className="checkout-label" htmlFor="checkout-email">Email address</label>
                  <input
                    id="checkout-email"
                    className="checkout-input"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </>
              )}
              <p className="muted small">
                {user
                  ? `Your e-ticket and receipt go to ${user.email}.`
                  : 'Your e-ticket and receipt are sent to this address.'}
              </p>

              <button
                type="submit"
                className="btn-pay"
                disabled={status === 'creating' || status === 'paying' || !emailValid}
              >
                {status === 'paying' ? 'Processing...' : `Pay ${money(total)}`}
              </button>

              <p className="muted small">🔒 We never see your card details — Paystack processes them for us.</p>
            </>
          ) : (
            <>
              <h2>💳 Card Details</h2>
              <p className="muted small">Test card: 4242 4242 4242 4242 · any future date · any CVC</p>

              <div className="card-element">
                <CardElement
                  options={{
                    style: {
                      base: {
                        fontSize: '16px',
                        color: '#151515',
                        fontFamily: 'Ubuntu, Arimo, sans-serif',
                        '::placeholder': { color: '#9aa5b1' }
                      }
                    }
                  }}
                />
              </div>

              <button
                type="submit"
                className="btn-pay"
                disabled={
                  !intents[legs[0]?.id] ||
                  (!stripe && !allDemo) ||
                  status === 'paying' ||
                  status === 'creating'
                }
              >
                {status === 'paying' ? 'Processing...' : `Pay ${money(total)}`}
              </button>

              {allDemo && (
                <p className="muted small">
                  No payment keys configured on the server — clicking Pay simulates a successful booking.
                </p>
              )}
            </>
          )}

          {message && status !== 'error' && <p className="form-message error">{message}</p>}
        </form>
        )}
      </section>
    </div>
  );
};

export default Checkout;
