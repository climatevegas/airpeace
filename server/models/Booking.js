const mongoose = require('mongoose');

/**
 * A confirmed booking (saved after the card payment succeeds).
 * When Stripe is configured, the server re-verifies every PaymentIntent
 * with Stripe before storing — a booking can't be faked from the browser.
 */
const bookingSchema = new mongoose.Schema(
  {
    userId: { type: String, index: true },
    legs: [
      {
        flightId: String,
        flightNumber: String,
        origin: String,
        destination: String,
        departureTime: String,
        amount: Number, // dollars, per leg
        paymentIntentId: String
      }
    ],
    totalAmount: { type: Number, required: true },
    currency: { type: String, default: 'usd' },
    paymentIntentIds: [String],
    demo: { type: Boolean, default: false }, // true when no Stripe key (demo mode)
    status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Booking', bookingSchema);
