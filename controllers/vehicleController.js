// controllers/vehicleController.js
// Handles all Vehicle CRUD operations and filtering

const { validationResult } = require('express-validator');
const Vehicle = require('../models/Vehicle');
const { sendSuccess, sendError } = require('../utils/apiResponse');

// ─── GET /api/vehicles ────────────────────────────────────────────────────────

/**
 * Get all vehicles with optional filters.
 * Supports query params: type, availability, min_price, max_price, location, fuel_type
 *
 * Example: GET /api/vehicles?type=car&availability=true&max_price=200
 */
const getVehicles = async (req, res) => {
  try {
    const {
      type,
      availability,
      min_price,
      max_price,
      location,
      fuel_type,
      page = 1,
      limit = 10,
      sort_by = 'price_per_hour',
      order = 'asc',
    } = req.query;

    // Build filter object dynamically based on provided query params
    const filter = {};

    if (type) filter.type = type;
    if (location) filter.location = { $regex: location, $options: 'i' }; // case-insensitive
    if (fuel_type) filter.fuel_type = fuel_type;

    // Availability filter: convert string 'true'/'false' to boolean
    if (availability !== undefined) {
      filter.availability_status = availability === 'true';
    }

    // Price range filter
    if (min_price || max_price) {
      filter.price_per_hour = {};
      if (min_price) filter.price_per_hour.$gte = Number(min_price);
      if (max_price) filter.price_per_hour.$lte = Number(max_price);
    }

    // Pagination
    const skip = (Number(page) - 1) * Number(limit);
    const sortOrder = order === 'desc' ? -1 : 1;

    const vehicles = await Vehicle.find(filter)
      .sort({ [sort_by]: sortOrder })
      .skip(skip)
      .limit(Number(limit));

    const total = await Vehicle.countDocuments(filter);

    return sendSuccess(
      res,
      {
        vehicles,
        pagination: {
          total,
          page:       Number(page),
          limit:      Number(limit),
          total_pages: Math.ceil(total / Number(limit)),
        },
      },
      'Vehicles fetched successfully.'
    );
  } catch (error) {
    console.error('getVehicles error:', error);
    return sendError(res, 'Failed to fetch vehicles.', 500);
  }
};

// ─── GET /api/vehicles/:id ────────────────────────────────────────────────────

/**
 * Get a single vehicle by ID.
 */
const getVehicleById = async (req, res) => {
  try {
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) {
      return sendError(res, 'Vehicle not found.', 404);
    }
    return sendSuccess(res, vehicle, 'Vehicle fetched successfully.');
  } catch (error) {
    return sendError(res, 'Failed to fetch vehicle.', 500);
  }
};

// ─── POST /api/vehicles (Admin only) ─────────────────────────────────────────

/**
 * Add a new vehicle to the fleet.
 * Requires: protect + authorize('admin') middleware
 */
const createVehicle = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return sendError(res, 'Validation failed', 400, errors.array());
    }

    const vehicle = await Vehicle.create(req.body);

    return sendSuccess(res, vehicle, 'Vehicle added successfully!', 201);
  } catch (error) {
    console.error('createVehicle error:', error);
    return sendError(res, 'Failed to create vehicle.', 500);
  }
};

// ─── PUT /api/vehicles/:id (Admin only) ──────────────────────────────────────

/**
 * Update vehicle details (price, availability, etc.)
 * Requires: protect + authorize('admin') middleware
 */
const updateVehicle = async (req, res) => {
  try {
    const vehicle = await Vehicle.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new:          true,  // Return the updated document
        runValidators: true, // Run schema validators on update
      }
    );

    if (!vehicle) {
      return sendError(res, 'Vehicle not found.', 404);
    }

    return sendSuccess(res, vehicle, 'Vehicle updated successfully.');
  } catch (error) {
    return sendError(res, 'Failed to update vehicle.', 500);
  }
};

// ─── DELETE /api/vehicles/:id (Admin only) ───────────────────────────────────

/**
 * Remove a vehicle from the fleet.
 * Requires: protect + authorize('admin') middleware
 */
const deleteVehicle = async (req, res) => {
  try {
    // First check the vehicle isn't currently rented out
    const Rental = require('../models/Rental');
    const activeRental = await Rental.findOne({
      vehicle_id: req.params.id,
      status:     'active',
    });

    if (activeRental) {
      return sendError(
        res,
        'Cannot delete vehicle that is currently rented out.',
        400
      );
    }

    const vehicle = await Vehicle.findByIdAndDelete(req.params.id);
    if (!vehicle) {
      return sendError(res, 'Vehicle not found.', 404);
    }

    return sendSuccess(res, null, 'Vehicle deleted successfully.');
  } catch (error) {
    return sendError(res, 'Failed to delete vehicle.', 500);
  }
};

module.exports = {
  getVehicles,
  getVehicleById,
  createVehicle,
  updateVehicle,
  deleteVehicle,
};
