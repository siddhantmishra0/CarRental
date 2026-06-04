// models/Rental.js
// Mongoose schema for Rentals
// Tracks the lifecycle of every rental: booking → active → returned

const mongoose = require('mongoose');

const rentalSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
    },
    vehicle_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: [true, 'Vehicle ID is required'],
    },
    start_time: {
      type: Date,
      required: [true, 'Start time is required'],
      default: Date.now,
    },
    // When the user promises to return
    expected_return_time: {
      type: Date,
      required: [true, 'Expected return time is required'],
    },
    // Set when vehicle is actually returned
    actual_return_time: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['active', 'returned', 'cancelled'],
      default: 'active',
    },
    // Final computed cost (set on return)
    total_cost: {
      type: Number,
      default: 0,
    },
    // Detailed cost breakdown for invoice
    cost_breakdown: {
      base_cost: { type: Number, default: 0 },        // price_per_hour × hours
      late_fee: { type: Number, default: 0 },          // penalty for late return
      surge_charge: { type: Number, default: 0 },      // weekend / low stock surge
      discount_amount: { type: Number, default: 0 },   // first-time / long-term discount
      extended_hours: { type: Number, default: 0 },    // hours that were extended
    },
    // Extensions requested by user
    extensions: [
      {
        extended_at: { type: Date, default: Date.now },
        additional_hours: Number,
        new_expected_return: Date,
      },
    ],
    // Cancellation details
    cancelled_at: { type: Date, default: null },
    refund_amount: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

// Index for fast lookups by user and status
rentalSchema.index({ user_id: 1, status: 1 });
rentalSchema.index({ vehicle_id: 1, status: 1 });

module.exports = mongoose.model('Rental', rentalSchema);
