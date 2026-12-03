const jwt = require('jsonwebtoken');
const User = require('../models/User');
const crypto = require('crypto');

const JWT_SECRET = (process.env.JWT_SECRET || '').trim();

const COOKIE_OPTIONS = {
  httpOnly: true,        // JavaScript cannot read it — prevents XSS token theft
  secure: process.env.NODE_ENV === 'production', // HTTPS only in production
  sameSite: 'strict',    // CSRF protection
  maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
  path: '/',
};

/** Sign a 30-day login token. */
const signToken = (user) =>
  jwt.sign({ id: String(user._id), userId: user.userId, email: user.email || '' }, JWT_SECRET, {
    expiresIn: '30d'
  });

/** Only the fields the browser needs — never the password hash. */
const publicUser = (user) => ({
  userId: user.userId,
  firstName: user.firstName || '',
  lastName: user.lastName || '',
  fullName: user.fullName || `${user.firstName || ''} ${user.lastName || ''}`.trim(),
  email: user.email || '',
  phone: user.phone || '',
  emailVerified: user.emailVerified || false,
});

const EMAIL_RE = /^\S+@\S+\.\S+$/;

/**
 * @desc    Create an account (bcrypt-hashed password)
 * @route   POST /api/auth/register
 * @body    { firstName, lastName, email, phone?, password, userId? }
 */
const register = async (req, res) => {
  try {
    if (!JWT_SECRET) {
      return res.status(503).json({ message: 'Accounts are not configured on this server.' });
    }

    const { firstName, lastName, email, phone, password, userId } = req.body;

    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({ message: 'First name, last name, email and password are required.' });
    }
    if (!EMAIL_RE.test(String(email))) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ message: 'This email is already registered — please sign in instead.' });
    }

    // Upgrade the browser's anonymous document (keeps discount claims), or create one
    let user = userId ? await User.findOne({ userId: String(userId) }) : null;
    if (!user) {
      user = new User({
        userId: String(userId || `acct_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`)
      });
    }
    user.firstName = String(firstName).trim();
    user.lastName = String(lastName).trim();
    user.email = cleanEmail;
    user.phone = String(phone || '').trim();
    user.password = String(password);
    await user.save();

    const token = signToken(user);
    res.cookie('token', token, COOKIE_OPTIONS);

    return res.status(201).json({ message: 'Account created.', user: publicUser(user) });
  } catch (error) {
    console.error('Register error:', error.message);
    return res.status(500).json({ message: 'Could not create the account. Please try again.' });
  }
};

/**
 * @desc    Sign in with email + password
 * @route   POST /api/auth/login
 * @body    { email, password }
 */
const login = async (req, res) => {
  try {
    if (!JWT_SECRET) {
      return res.status(503).json({ message: 'Accounts are not configured on this server.' });
    }

    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select('+password');
    if (!user || !user.password || !(await user.comparePassword(String(password)))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user);
    res.cookie('token', token, COOKIE_OPTIONS);

    return res.json({ message: 'Signed in.', user: publicUser(user) });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({ message: 'Could not sign you in. Please try again.' });
  }
};

/**
 * @desc    The currently signed-in customer
 * @route   GET /api/auth/me   (reads token from HttpOnly cookie)
 */
const me = async (req, res) => {
  const token = req.cookies.token;
  if (!token) return res.status(401).json({ message: 'Please sign in.' });

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(payload.id);
    if (!user) {
      res.clearCookie('token');
      return res.status(401).json({ message: 'This session is no longer valid — please sign in again.' });
    }
    return res.json({ user: publicUser(user) });
  } catch (error) {
    res.clearCookie('token');
    return res.status(401).json({ message: 'Please sign in again.' });
  }
};

/**
 * @desc    Sign out — clear the HttpOnly cookie
 * @route   POST /api/auth/logout
 */
const logout = (req, res) => {
  res.clearCookie('token');
  return res.json({ message: 'Signed out.' });
};

/**
 * @desc    Forgot password — send reset token (stored in DB, email best-effort)
 * @route   POST /api/auth/forgot-password
 * @body    { email }
 */
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !EMAIL_RE.test(String(email))) {
      return res.status(400).json({ message: 'A valid email address is required.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      // Don't reveal whether the email exists
      return res.json({ message: 'If this email exists, a reset link has been sent.' });
    }

    // Generate reset token (expires in 1 hour)
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpires = Date.now() + 60 * 60 * 1000;

    user.passwordResetToken = resetToken;
    user.passwordResetExpires = resetExpires;
    await user.save();

    // Best-effort email (SMTP may not be configured)
    try {
      const { sendPasswordResetEmail } = require('../services/emailService');
      await sendPasswordResetEmail({
        to: user.email,
        token: resetToken,
        name: user.firstName || 'there',
      }).catch((err) => console.error('Email send failed:', err.message));
    } catch {
      // emailService not available — token is still valid in DB
    }

    return res.json({ message: 'If this email exists, a reset link has been sent.' });
  } catch (error) {
    console.error('Forgot password error:', error.message);
    return res.status(500).json({ message: 'Could not process the request.' });
  }
};

/**
 * @desc    Reset password with token
 * @route   POST /api/auth/reset-password
 * @body    { token, password }
 */
const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return res.status(400).json({ message: 'Token and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const user = await User.findOne({
      passwordResetToken: token,
      passwordResetExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired reset token.' });
    }

    user.password = String(password);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    return res.json({ message: 'Password reset successful. You can now sign in.' });
  } catch (error) {
    console.error('Reset password error:', error.message);
    return res.status(500).json({ message: 'Could not reset the password.' });
  }
};

module.exports = { register, login, me, logout, forgotPassword, resetPassword };
