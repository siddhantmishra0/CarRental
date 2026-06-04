// routes/vehicleRoutes.js
// Vehicle CRUD routes with admin protection

const express = require('express');
const { body } = require('express-validator');
const router = express.Router();

const {
  getVehicles,
  getVehicleById,
  createVehicle,
  updateVehicle,
  deleteVehicle,
} = require('../controllers/vehicleController');

const { protect }   = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

// ─── Validators ───────────────────────────────────────────────────────────────

const vehicleValidation = [
  body('name').trim().notEmpty().withMessage('Vehicle name is required'),
  body('type').isIn(['car', 'bike']).withMessage('Type must be car or bike'),
  body('price_per_hour')
    .isNumeric().withMessage('Price must be a number')
    .isFloat({ min: 1 }).withMessage('Price must be at least ₹1'),
  body('fuel_type')
    .isIn(['petrol', 'diesel', 'electric', 'hybrid'])
    .withMessage('Invalid fuel type'),
  body('location').trim().notEmpty().withMessage('Location is required'),
];

// ─── Routes ───────────────────────────────────────────────────────────────────

// Public routes (no auth required to browse)
router.get('/',    getVehicles);
router.get('/:id', getVehicleById);

// Admin-only routes
router.post('/',    protect, authorize('admin'), vehicleValidation, createVehicle);
router.put('/:id',  protect, authorize('admin'), updateVehicle);
router.delete('/:id', protect, authorize('admin'), deleteVehicle);

module.exports = router;
