const { getCachedPrice, getCachedCurrency, getFlightById, cachePrice, DISCOUNT_RATE } = require('./flightController');
const User = require('../models/User');
const Booking = require('../models/Booking');
const paystack = require('../services/paystackService');

// Paystack is the primary gateway now. Stripe stays as an optional fallback:
// it's only initialised when a REAL key is present — a placeholder like
// 'sk_test_****' (or nothing) simply disables it.
const rawStripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
const hasStripeKey = /^sk_(test|live)_[A-Za-z0-9]{8,}$/.test(rawStripeKey);
const stripe = hasStripeKey ? require('stripe')(rawStripeKey) : null;

if (!hasStripeKey && !paystack.hasPaystackKey) {
  console.warn('⚠️  No payment keys (Paystack or Stripe) — bookings will run in DEMO mode.');
} else if (!hasStripeKey) {
  console.warn('ℹ️  Stripe not configured (optional) — Paystack is the active payment gateway.');
}

/**
 * Work out a leg's TRUE ticket price on the SERVER: search cache first, mock
 * data as backup, then the MongoDB discount. Both the Paystack and Stripe
 * flows use this — a price typed into the browser is never trusted.
 */
const resolveLeg = async (flightId, userId) => {
  let basePrice = getCachedPrice(flightId);
  if (basePrice === null) {
    const mockFlight = getFlightById(flightId);
    if (mockFlight) {
      basePrice = Number(mockFlight.price);
      cachePrice(flightId, basePrice);
    }
  }
  if (basePrice === null) return null;

  const currency = getCachedCurrency(flightId) || 'USD';

  const user = userId ? await User.findOne({ userId }) : null;
  const discountApplied = Boolean(user && user.claimedDiscount);
  const finalPrice = discountApplied ? basePrice * (1 - DISCOUNT_RATE) : basePrice;

  return { flightId: String(flightId), basePrice, finalPrice, currency, discountApplied, user };
};

const createPaymentIntent = async (req, res) => {
  try {
    const { flightId, userId } = req.body;

    if (!flightId) {
      return res.status(400).json({ message: 'Missing flight ID.' });
    }

    const leg = await resolveLeg(flightId, userId);
    if (!leg) {
      return res.status(404).json({ message: 'This fare is no longer available. Please search again.' });
    }
    const { basePrice, finalPrice, currency, discountApplied } = leg;

    const metadata = {
      flight_id: String(flightId),
      user_id: String(userId || ''),
      discount: discountApplied ? '30%' : 'none'
    };

    let clientSecret;
    let demo = false;

    if (stripe) {
      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(finalPrice * 100),
        currency: currency.toLowerCase(),
        description: `Flight booking${discountApplied ? ' (30% Off)' : ''} - ID: ${flightId}`,
        metadata
      });
      clientSecret = paymentIntent.client_secret;
    } else {
      clientSecret = `demo_pi_${Date.now()}_secret_${Math.random().toString(36).slice(2, 10)}`;
      demo = true;
    }

    return res.status(200).json({
      clientSecret,
      demo,
      flightId,
      amount: Math.round(finalPrice * 100),
      basePrice: basePrice.toFixed(2),
      finalPrice: finalPrice.toFixed(2),
      currency,
      discountApplied
    });
  } catch (error) {
    console.error('Stripe Error:', error.message);
    return res.status(500).json({ message: 'Failed to create payment intent.', error: error.message });
  }
};

const registerDiscountClaim = async (req, res) => {
  try {
    const { userId, flightId } = req.body;

    if (!userId) {
      return res.status(400).json({ message: 'No user ID provided to claim discount.' });
    }

    await User.findOneAndUpdate(
      { userId },
      {
        $set: {
          isNewUser: true,
          claimedDiscount: true,
          flightId: flightId || null,
          claimedOn: new Date()
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.status(200).json({
      message: 'Discount successfully claimed. 30% OFF is now active on your prices.',
      userId
    });
  } catch (error) {
    console.error('Claim discount error:', error.message);
    return res.status(500).json({ message: 'Could not save the discount claim. Please try again.' });
  }
};

const getClaimStatus = async (req, res) => {
  try {
    const user = req.query.userId
      ? await User.findOne({ userId: req.query.userId }).lean()
      : null;
    const summary = user
      ? {
          userId: user.userId,
          isNewUser: user.isNewUser,
          claimedDiscount: user.claimedDiscount,
          flightId: user.flightId,
          claimedOn: user.claimedOn
        }
      : null;
    return res.json({ claimed: Boolean(user && user.claimedDiscount), user: summary });
  } catch (error) {
    console.error('Claim status error:', error.message);
    return res.status(500).json({ message: 'Could not read the claim status.' });
  }
};

const confirmBooking = async (req, res) => {
  try {
    const { userId, legs, demo } = req.body;

    if (!Array.isArray(legs) || legs.length === 0) {
      return res.status(400).json({ message: 'At least one flight leg is required.' });
    }

    const cleanLegs = legs.map((leg) => ({
      flightId: String(leg.flightId || ''),
      flightNumber: String(leg.flightNumber || ''),
      origin: String(leg.origin || ''),
      destination: String(leg.destination || ''),
      departureTime: String(leg.departureTime || ''),
      amount: Number(leg.amount) || 0,
      paymentIntentId: String(leg.paymentIntentId || '')
    }));

    const isDemo = Boolean(demo) || !stripe;

    if (!isDemo) {
      for (const leg of cleanLegs) {
        if (!leg.paymentIntentId) {
          return res.status(400).json({ message: 'Missing payment reference for a flight leg.' });
        }
        const intent = await stripe.paymentIntents.retrieve(leg.paymentIntentId);
        if (!intent || intent.status !== 'succeeded') {
          return res.status(402).json({ message: 'Payment for this booking is not completed.' });
        }
        leg.amount = Number(intent.amount) / 100;
      }
    }

    const booking = await Booking.create({
      userId: userId || null,
      legs: cleanLegs,
      totalAmount: cleanLegs.reduce((sum, leg) => sum + leg.amount, 0),
      currency: 'usd',
      paymentIntentIds: cleanLegs.map((leg) => leg.paymentIntentId).filter(Boolean),
      demo: isDemo
    });

    return res.status(201).json({ message: 'Booking confirmed and saved.', booking });
  } catch (error) {
    console.error('Confirm booking error:', error.message);
    return res.status(500).json({
      message: 'Could not save the booking. Please contact support with your payment reference.'
    });
  }
};

const myBookings = async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) {
      return res.status(400).json({ message: 'userId is required.' });
    }
    const bookings = await Booking.find({ userId }).sort({ createdAt: -1 }).limit(20);
    return res.json({ bookings });
  } catch (error) {
    console.error('My bookings error:', error.message);
    return res.status(500).json({ message: 'Could not load your bookings.' });
  }
};

const getPaymentConfig = (req, res) => {
  return res.json({
    paystack: {
      enabled: paystack.hasPaystackKey,
      live: paystack.isLive,
      publicKey: paystack.publicKey
    },
    stripe: { enabled: hasStripeKey },
    demo: !paystack.hasPaystackKey && !hasStripeKey
  });
};

const paystackInitialize = async (req, res) => {
  try {
    if (!paystack.hasPaystackKey) {
      return res.status(503).json({ message: 'Paystack is not configured on this server.' });
    }

    const { flightIds, userId, email } = req.body;

    if (!Array.isArray(flightIds) || flightIds.length === 0) {
      return res.status(400).json({ message: 'At least one flight leg is required.' });
    }
    if (!email || !/^\S+@\S+\.\S+$/.test(String(email))) {
      return res.status(400).json({ message: 'A valid email address is required.' });
    }

    const legs = [];
    for (const id of flightIds) {
      const leg = await resolveLeg(String(id), userId);
      if (!leg) {
        return res.status(404).json({ message: 'This fare is no longer available. Please search again.' });
      }
      legs.push(leg);
    }

    const total = legs.reduce((sum, leg) => sum + leg.finalPrice, 0);
    const currency = legs[0].currency;
    const chargeAmount = paystack.toKobo(total, currency);

    const reference = `AP1-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    const tx = await paystack.initialize({
      email: String(email),
      amountKobo: chargeAmount,
      reference,
      metadata: {
        flight_ids: legs.map((leg) => leg.flightId).join(','),
        user_id: String(userId || ''),
        fare_total: total.toFixed(2),
        fare_currency: currency
      }
    });

    return res.status(200).json({
      reference: tx.reference || reference,
      accessCode: tx.access_code || null,
      publicKey: paystack.publicKey,
      chargeAmount, // kobo
      chargeCurrency: 'NGN',
      total,
      currency,
      discountApplied: legs.some((leg) => leg.discountApplied),
      legs: legs.map((leg) => ({
        flightId: leg.flightId,
        finalPrice: Number(leg.finalPrice.toFixed(2)),
        basePrice: Number(leg.basePrice.toFixed(2)),
        currency: leg.currency,
        discountApplied: leg.discountApplied
      }))
    });
  } catch (error) {
    console.error('Paystack initialize error:', error.message);
    return res.status(error.status || 500).json({ message: error.message || 'Could not start the Paystack payment.' });
  }
};

const paystackVerifyBooking = async (req, res) => {
  try {
    if (!paystack.hasPaystackKey) {
      return res.status(503).json({ message: 'Paystack is not configured on this server.' });
    }

    const { reference, userId } = req.body;
    const display = Array.isArray(req.body.legs) ? req.body.legs : [];

    if (!reference) {
      return res.status(400).json({ message: 'Missing payment reference.' });
    }
    if (display.length === 0) {
      return res.status(400).json({ message: 'At least one flight leg is required.' });
    }

    const tx = await paystack.verify(reference);
    if (!tx || tx.status !== 'success') {
      return res.status(402).json({
        message: `This payment was not completed. If money left your account, contact support with reference ${reference}.`
      });
    }

    const resolvedLegs = [];
    for (const leg of display) {
      const resolved = await resolveLeg(String(leg.flightId || ''), userId);
      if (!resolved) {
        return res.status(404).json({
          message: 'A fare in this booking is no longer available. Please contact support.'
        });
      }
      resolvedLegs.push({ resolved, shown: leg });
    }

    const fareTotal = resolvedLegs.reduce((sum, item) => sum + item.resolved.finalPrice, 0);
    const fareCurrency = resolvedLegs[0].resolved.currency;
    const expectedKobo = paystack.toKobo(fareTotal, fareCurrency);

    if (Number(tx.amount) !== expectedKobo) {
      return res.status(409).json({
        message: `The paid amount does not match the fare total. If money left your account, contact support with reference ${reference}.`
      });
    }

    const legs = resolvedLegs.map(({ resolved, shown }) => ({
      flightId: resolved.flightId,
      flightNumber: String(shown.flightNumber || ''),
      origin: String(shown.origin || ''),
      destination: String(shown.destination || ''),
      departureTime: String(shown.departureTime || ''),
      amount: Number(resolved.finalPrice.toFixed(2)),
      paymentIntentId: String(reference)
    }));

    const booking = await Booking.create({
      userId: userId || null,
      legs,
      totalAmount: legs.reduce((sum, leg) => sum + leg.amount, 0),
      currency: fareCurrency.toLowerCase(),
      paymentIntentIds: [String(reference)],
      demo: false
    });

    return res.status(201).json({ message: 'Booking confirmed and saved.', booking });
  } catch (error) {
    console.error('Paystack verify error:', error.message);
    return res.status(error.status || 500).json({
      message:
        error.message ||
        `Could not verify the payment${req.body?.reference ? ` (reference ${req.body.reference})` : ''}.`
    });
  }
};

module.exports = {
  createPaymentIntent,
  registerDiscountClaim,
  getClaimStatus,
  confirmBooking,
  myBookings,
  getPaymentConfig,
  paystackInitialize,
  paystackVerifyBooking
};
