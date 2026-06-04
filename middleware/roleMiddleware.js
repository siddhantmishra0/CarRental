// middleware/roleMiddleware.js
// Role-Based Access Control (RBAC) Middleware
// Restricts routes to specific user roles (e.g., admin only)

const { sendError } = require('../utils/apiResponse');

/**
 * Middleware: authorize(...roles)
 * Returns a middleware function that only allows users with specified roles.
 *
 * Must be used AFTER the `protect` middleware (requires req.user to be set).
 *
 * Usage:
 *   router.post('/vehicles', protect, authorize('admin'), createVehicle)
 *   router.delete('/vehicles/:id', protect, authorize('admin'), deleteVehicle)
 *
 * @param {...string} roles - allowed roles (e.g., 'admin', 'customer')
 * @returns {Function} Express middleware
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 'Not authenticated.', 401);
    }

    if (!roles.includes(req.user.role)) {
      return sendError(
        res,
        `Access denied. Only [${roles.join(', ')}] can perform this action.`,
        403
      );
    }

    next();
  };
};

module.exports = { authorize };
