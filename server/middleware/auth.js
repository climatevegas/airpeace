const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Requires a valid HttpOnly "token" cookie and attaches the matching
 * user document as req.user. Used by protected endpoints.
 */
module.exports = async function protect(req, res, next) {
  try {
    const token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ message: 'Please sign in.' });
    }

    const payload = jwt.verify(token, (process.env.JWT_SECRET || '').trim());
    const user = await User.findById(payload.id);
    if (!user) {
      return res.status(401).json({ message: 'This session is no longer valid — please sign in again.' });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Please sign in again.' });
  }
};
