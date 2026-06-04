// routes/billingRoutes.js
// Invoice and admin analytics routes

const express = require('express');
const router = express.Router();

const { getInvoice, getAdminAnalytics } = require('../controllers/billingController');
const { protect }   = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

// All billing routes need authentication
router.use(protect);

// Customer/Admin: Get invoice for a specific rental
router.get('/invoice/:rentalId', getInvoice);

// Admin only: Dashboard analytics
router.get('/analytics', authorize('admin'), getAdminAnalytics);

module.exports = router;
