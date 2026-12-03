const express = require('express');
const router = express.Router();

// One require, all controllers
const {
  createPaymentIntent,
  registerDiscountClaim,
  getClaimStatus,
  confirmBooking,
  myBookings,
  getPaymentConfig,
  paystackInitialize,
  paystackVerifyBooking
} = require('../controllers/bookingController');

// POST /api/booking/create-payment-intent
router.post('/create-payment-intent', createPaymentIntent);

// POST /api/booking/claim-discount   <- the client must call THIS url (was /api/users/...)
router.post('/claim-discount', registerDiscountClaim);

// GET /api/booking/claim-status?userId=...
router.get('/claim-status', getClaimStatus);

// GET /api/booking/payment-config — which payment gateways are ready (public info)
router.get('/payment-config', getPaymentConfig);

// POST /api/booking/confirm — save the booking after the payment succeeds
router.post('/confirm', confirmBooking);

// Paystack — the primary gateway: initialize → popup → verify & save
router.post('/paystack/initialize', paystackInitialize);
router.post('/paystack/verify', paystackVerifyBooking);

// GET /api/booking/my?userId=... — a customer's bookings (newest first)
router.get('/my', myBookings);

module.exports = router;
