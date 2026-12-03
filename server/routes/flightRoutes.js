const express = require('express');
const router = express.Router();

// Everything is destructured in ONE require — cleaner than two separate lines
const {
  searchFlights,
  searchAirports
} = require('../controllers/flightController');

// GET /api/flights/search?origin=JFK&destination=LHR&departureDate=2026-10-25
router.get('/search', searchFlights);

// GET /api/flights/airports?q=lag  — autocomplete suggestions
router.get('/airports', searchAirports);

module.exports = router;
