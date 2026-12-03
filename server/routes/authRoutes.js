const express = require('express');
const router = express.Router();

const protect = require('../middleware/auth');
const authController = require('../controllers/authController');

// POST /api/auth/register — create an account (upgrades the anonymous user)
router.post('/register', authController.register);

// POST /api/auth/login — email + password → HttpOnly cookie
router.post('/login', authController.login);

// POST /api/auth/logout — clear the HttpOnly cookie
router.post('/logout', authController.logout);

// GET /api/auth/me — the currently signed-in customer (HttpOnly cookie)
router.get('/me', protect, authController.me);

// POST /api/auth/forgot-password — send reset token (best-effort email)
router.post('/forgot-password', authController.forgotPassword);

// POST /api/auth/reset-password — reset password with token
router.post('/reset-password', authController.resetPassword);

module.exports = router;
