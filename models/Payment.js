// models/Payment.js
// Mongoose schema for Payments
// Records payment against a completed rental

const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    rental_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Rental',
      required: [true, 'Rental ID is required'],
      unique: true, // One payment record per rental
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0, 'Amount cannot be negative'],
    },
    payment_status: {
      type: String,
      enum: ['pending', 'completed', 'refunded', 'failed'],
      default: 'pending',
    },
    payment_method: {
      type: String,
      enum: ['cash', 'card', 'upi', 'wallet'],
      required: [true, 'Payment method is required'],
    },
    // Transaction ID from payment gateway (if integrated)
    transaction_id: {
      type: String,
      default: null,
    },
    paid_at: {
      type: Date,
      default: null,
    },
    // Refund details (for cancellations)
    refund_amount: {
      type: Number,
      default: 0,
    },
    refunded_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Payment', paymentSchema);
