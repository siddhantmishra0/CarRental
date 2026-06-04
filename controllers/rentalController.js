// controllers/rentalController.js
// Handles Rent, Return, Extend, Cancel, and Booking History

const { validationResult } = require('express-validator');
const Rental  = require('../models/Rental');
const Vehicle = require('../models/Vehicle');
const User    = require('../models/User');
const Payment = require('../models/Payment');
const { calculateBilling, calculateCancellationRefund, getQuote, getHoursDiff } = require('../utils/pricingEngine');
const { sendSuccess, sendError } = require('../utils/apiResponse');

// ─── Max active rentals per user ──────────────────────────────────────────────
const MAX_ACTIVE_RENTALS = 2;

// ─── POST /api/rentals/rent ───────────────────────────────────────────────────

/**
 * Book a vehicle.
 *
 * Business rules enforced:
 *  ✓ Vehicle must be available
 *  ✓ User cannot have more than 2 active rentals
 *  ✓ Expected return must be in the future
 *  ✓ Cost quote is calculated before confirming
 */
const rentVehicle = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return sendError(res, 'Validation failed', 400, errors.array());
    }

    const { vehicle_id, expected_return_time } = req.body;
    const userId = req.user.id;

    // ── Rule 1: Vehicle must exist and be available ──────────────────────────
    const vehicle = await Vehicle.findById(vehicle_id);
    if (!vehicle) {
      return sendError(res, 'Vehicle not found.', 404);
    }
    if (!vehicle.availability_status) {
      return sendError(res, 'Vehicle is not available for rental.', 400);
    }

    // ── Rule 2: Expected return must be in the future ────────────────────────
    const startTime   = new Date();
    const returnTime  = new Date(expected_return_time);

    if (returnTime <= startTime) {
      return sendError(res, 'Expected return time must be in the future.', 400);
    }

    // ── Rule 3: Max 2 active rentals per user ─────────────────────────────────
    const activeRentalsCount = await Rental.countDocuments({
      user_id: userId,
      status:  'active',
    });

    if (activeRentalsCount >= MAX_ACTIVE_RENTALS) {
      return sendError(
        res,
        `You already have ${MAX_ACTIVE_RENTALS} active rentals. Please return a vehicle first.`,
        400
      );
    }

    // ── Rule 4: Prevent double-booking (vehicle already rented out) ────────
    const existingRental = await Rental.findOne({
      vehicle_id,
      status: 'active',
    });
    if (existingRental) {
      return sendError(res, 'Vehicle is already rented out.', 409);
    }

    // ── Calculate estimated cost before booking ───────────────────────────────
    const user  = await User.findById(userId);
    const quote = await getQuote({
      pricePerHour:  vehicle.price_per_hour,
      vehicleType:   vehicle.type,
      startTime,
      expectedReturn: returnTime,
      isFirstTimeUser: !user.hasRentedBefore,
    });

    // ── Create the rental ──────────────────────────────────────────────────────
    const rental = await Rental.create({
      user_id:              userId,
      vehicle_id,
      start_time:           startTime,
      expected_return_time: returnTime,
      status:               'active',
      cost_breakdown: {
        base_cost:     quote.base_cost,
        surge_charge:  quote.surge_charge,
        discount_amount: quote.discount_amount,
      },
    });

    // ── Mark vehicle as unavailable ────────────────────────────────────────────
    await Vehicle.findByIdAndUpdate(vehicle_id, {
      availability_status: false,
      $inc: { totalRentals: 1 },
    });

    return sendSuccess(
      res,
      {
        rental,
        estimated_cost: quote,
      },
      'Vehicle rented successfully! Drive safe 🚗',
      201
    );
  } catch (error) {
    console.error('rentVehicle error:', error);
    return sendError(res, 'Failed to process rental.', 500);
  }
};

// ─── POST /api/rentals/return/:rentalId ──────────────────────────────────────

/**
 * Return a vehicle and compute final billing.
 *
 * Steps:
 *  1. Find active rental
 *  2. Compute actual duration and any late fees
 *  3. Update rental record with actual return time + final cost
 *  4. Mark vehicle as available again
 *  5. Update user's rental history flag for future discount eligibility
 *  6. Create Payment record
 */
const returnVehicle = async (req, res) => {
  try {
    const { rentalId } = req.params;
    const { payment_method = 'cash' } = req.body;

    // ── Find rental ────────────────────────────────────────────────────────────
    const rental = await Rental.findById(rentalId).populate('vehicle_id');
    if (!rental) {
      return sendError(res, 'Rental not found.', 404);
    }

    // ── Ensure the rental belongs to this user (or admin can override) ─────────
    if (
      rental.user_id.toString() !== req.user.id &&
      req.user.role !== 'admin'
    ) {
      return sendError(res, 'Not authorized to return this rental.', 403);
    }

    if (rental.status !== 'active') {
      return sendError(res, `Rental is already ${rental.status}.`, 400);
    }

    const actualReturn = new Date();
    const vehicle      = rental.vehicle_id;

    // ── Fetch user to check first-time status ──────────────────────────────────
    const user = await User.findById(rental.user_id);

    // ── Calculate final billing ────────────────────────────────────────────────
    const billing = await calculateBilling({
      pricePerHour:    vehicle.price_per_hour,
      vehicleType:     vehicle.type,
      startTime:       rental.start_time,
      expectedReturn:  rental.expected_return_time,
      actualReturn,
      isFirstTimeUser: !user.hasRentedBefore,
    });

    // ── Update rental record ───────────────────────────────────────────────────
    rental.actual_return_time = actualReturn;
    rental.status             = 'returned';
    rental.total_cost         = billing.total_cost;
    rental.cost_breakdown = {
      base_cost:       billing.base_cost,
      late_fee:        billing.late_fee,
      surge_charge:    billing.surge_charge,
      discount_amount: billing.discount_amount,
    };
    await rental.save();

    // ── Mark vehicle as available again ───────────────────────────────────────
    await Vehicle.findByIdAndUpdate(vehicle._id, {
      availability_status: true,
      $inc: { totalRevenue: billing.total_cost },
    });

    // ── Update user's rental history ───────────────────────────────────────────
    await User.findByIdAndUpdate(rental.user_id, {
      hasRentedBefore: true,
      $inc: { totalRentals: 1 },
    });

    // ── Create Payment record ──────────────────────────────────────────────────
    const payment = await Payment.create({
      rental_id:      rentalId,
      amount:         billing.total_cost,
      payment_status: 'completed',
      payment_method,
      paid_at:        new Date(),
    });

    return sendSuccess(
      res,
      {
        rental,
        billing,
        payment,
      },
      'Vehicle returned successfully! Thank you 🙏'
    );
  } catch (error) {
    console.error('returnVehicle error:', error);
    return sendError(res, 'Failed to process return.', 500);
  }
};

// ─── PUT /api/rentals/extend/:rentalId ───────────────────────────────────────

/**
 * Extend an active rental by N additional hours.
 * The extension must be at least 1 hour.
 */
const extendRental = async (req, res) => {
  try {
    const { rentalId }       = req.params;
    const { additional_hours } = req.body;

    if (!additional_hours || additional_hours < 1) {
      return sendError(res, 'Additional hours must be at least 1.', 400);
    }

    const rental = await Rental.findById(rentalId).populate('vehicle_id');
    if (!rental) {
      return sendError(res, 'Rental not found.', 404);
    }

    if (rental.user_id.toString() !== req.user.id) {
      return sendError(res, 'Not authorized to extend this rental.', 403);
    }

    if (rental.status !== 'active') {
      return sendError(res, `Cannot extend a ${rental.status} rental.`, 400);
    }

    // Calculate new expected return time
    const currentExpected = new Date(rental.expected_return_time);
    const newExpectedReturn = new Date(
      currentExpected.getTime() + additional_hours * 60 * 60 * 1000
    );

    // Log the extension
    rental.extensions.push({
      extended_at:       new Date(),
      additional_hours:  Number(additional_hours),
      new_expected_return: newExpectedReturn,
    });

    rental.expected_return_time = newExpectedReturn;
    await rental.save();

    return sendSuccess(
      res,
      { rental, new_expected_return: newExpectedReturn },
      `Rental extended by ${additional_hours} hour(s).`
    );
  } catch (error) {
    console.error('extendRental error:', error);
    return sendError(res, 'Failed to extend rental.', 500);
  }
};

// ─── POST /api/rentals/cancel/:rentalId ──────────────────────────────────────

/**
 * Cancel an active rental with partial refund logic.
 *
 * Refund Policy:
 *  > 12 hrs before start → 90% refund
 *  6–12 hrs before start → 50% refund
 *  < 6  hrs before start → No refund
 */
const cancelRental = async (req, res) => {
  try {
    const { rentalId } = req.params;

    const rental = await Rental.findById(rentalId).populate('vehicle_id');
    if (!rental) {
      return sendError(res, 'Rental not found.', 404);
    }

    if (rental.user_id.toString() !== req.user.id) {
      return sendError(res, 'Not authorized to cancel this rental.', 403);
    }

    if (rental.status !== 'active') {
      return sendError(res, `Rental is already ${rental.status}.`, 400);
    }

    const now            = new Date();
    const amountEstimate = rental.cost_breakdown.base_cost || 0;

    const refundInfo = calculateCancellationRefund(
      amountEstimate,
      rental.start_time,
      now
    );

    // Update rental status
    rental.status       = 'cancelled';
    rental.cancelled_at = now;
    rental.refund_amount = refundInfo.refundAmount;
    await rental.save();

    // Free up vehicle
    await Vehicle.findByIdAndUpdate(rental.vehicle_id._id, {
      availability_status: true,
    });

    return sendSuccess(
      res,
      {
        rental,
        refund: refundInfo,
      },
      'Rental cancelled successfully.'
    );
  } catch (error) {
    console.error('cancelRental error:', error);
    return sendError(res, 'Failed to cancel rental.', 500);
  }
};

// ─── GET /api/rentals/my ─────────────────────────────────────────────────────

/**
 * Get all rentals for the currently logged-in user.
 * With pagination and status filter.
 */
const getMyRentals = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const filter = { user_id: req.user.id };

    if (status) filter.status = status;

    const skip = (Number(page) - 1) * Number(limit);

    const rentals = await Rental.find(filter)
      .populate('vehicle_id', 'name type price_per_hour location')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await Rental.countDocuments(filter);

    return sendSuccess(
      res,
      {
        rentals,
        pagination: {
          total,
          page:       Number(page),
          limit:      Number(limit),
          total_pages: Math.ceil(total / Number(limit)),
        },
      },
      'Rental history fetched.'
    );
  } catch (error) {
    return sendError(res, 'Failed to fetch rental history.', 500);
  }
};

// ─── GET /api/rentals (Admin: all rentals) ────────────────────────────────────

/**
 * Admin: get all rentals across all users, with filters.
 */
const getAllRentals = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;

    const skip = (Number(page) - 1) * Number(limit);

    const rentals = await Rental.find(filter)
      .populate('user_id', 'name email')
      .populate('vehicle_id', 'name type price_per_hour')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await Rental.countDocuments(filter);

    return sendSuccess(res, { rentals, total }, 'All rentals fetched.');
  } catch (error) {
    return sendError(res, 'Failed to fetch rentals.', 500);
  }
};

module.exports = {
  rentVehicle,
  returnVehicle,
  extendRental,
  cancelRental,
  getMyRentals,
  getAllRentals,
};
