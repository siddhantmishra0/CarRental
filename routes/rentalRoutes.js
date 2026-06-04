// routes/rentalRoutes.js
// Rental lifecycle routes: book, return, extend, cancel, history

const express = require('express');
const { body } = require('express-validator');
const router = express.Router();

const {
  rentVehicle,
  returnVehicle,
  extendRental,
  cancelRental,
  getMyRentals,
  getAllRentals,
} = require('../controllers/rentalController');

const { protect }   = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

// ─── Validators ───────────────────────────────────────────────────────────────

const rentValidation = [
  body('vehicle_id')
    .notEmpty().withMessage('Vehicle ID is required')
    .isMongoId().withMessage('Invalid vehicle ID format'),

  body('expected_return_time')
    .notEmpty().withMessage('Expected return time is required')
    .isISO8601().withMessage('Must be a valid ISO 8601 date (e.g., 2025-12-01T14:00:00Z)'),
];

// ─── Routes ───────────────────────────────────────────────────────────────────

// All routes need authentication
router.use(protect);

router.post('/rent',                  rentValidation, rentVehicle);         // Customer: book
router.post('/return/:rentalId',      returnVehicle);                       // Customer/Admin: return
router.put('/extend/:rentalId',       extendRental);                        // Customer: extend
router.post('/cancel/:rentalId',      cancelRental);                        // Customer: cancel
router.get('/my',                     getMyRentals);                        // Customer: own history
router.get('/',   authorize('admin'), getAllRentals);                        // Admin: all rentals

module.exports = router;