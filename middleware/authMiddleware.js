// middleware/authMiddleware.js
// JWT Authentication Middleware
// Verifies Bearer token from Authorization header and attaches user to request

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendError } = require('../utils/apiResponse');

/**
 * Middleware: protect
 * Validates JWT token in the Authorization header.
 * Attaches the decoded user object to req.user.
 *
 * Usage: router.get('/route', protect, controllerFn)
 */
const protect = async (req, res, next) => {
  try {
    let token;

    // Extract token from "Authorization: Bearer <token>" header
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer ')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return sendError(res, 'Not authorized. Please login first.', 401);
    }

    // Verify token signature and expiry
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Fetch user from DB to ensure they still exist (e.g., account not deleted)
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return sendError(res, 'User no longer exists.', 401);
    }

    // Attach user to request for downstream controllers
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return sendError(res, 'Session expired. Please login again.', 401);
    }
    if (error.name === 'JsonWebTokenError') {
      return sendError(res, 'Invalid token. Please login again.', 401);
    }
    return sendError(res, 'Authentication failed.', 500);
  }
};

module.exports = { protect };
