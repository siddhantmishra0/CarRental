// controllers/billingController.js
// Invoice generation and Admin Analytics

const Rental  = require('../models/Rental');
const Payment = require('../models/Payment');
const Vehicle = require('../models/Vehicle');
const User    = require('../models/User');
const { sendSuccess, sendError } = require('../utils/apiResponse');

// ─── GET /api/billing/invoice/:rentalId ──────────────────────────────────────

/**
 * Generate a detailed invoice for a completed rental.
 * Returns full cost breakdown, vehicle info, and payment status.
 */
const getInvoice = async (req, res) => {
  try {
    const { rentalId } = req.params;

    // Fetch rental with vehicle and user details
    const rental = await Rental.findById(rentalId)
      .populate('vehicle_id', 'name type price_per_hour fuel_type location')
      .populate('user_id', 'name email');

    if (!rental) {
      return sendError(res, 'Rental not found.', 404);
    }

    // Only the owner or admin can view the invoice
    if (
      rental.user_id._id.toString() !== req.user.id &&
      req.user.role !== 'admin'
    ) {
      return sendError(res, 'Access denied. Not your rental.', 403);
    }

    // Fetch associated payment record
    const payment = await Payment.findOne({ rental_id: rentalId });

    // Calculate duration for display
    const endTime    = rental.actual_return_time || rental.expected_return_time;
    const durationMs = new Date(endTime) - new Date(rental.start_time);
    const hours      = Math.ceil(durationMs / (1000 * 60 * 60));

    // Build invoice object
    const invoice = {
      invoice_number: `INV-${rentalId.toString().slice(-6).toUpperCase()}`,
      generated_at:   new Date(),

      customer: {
        name:  rental.user_id.name,
        email: rental.user_id.email,
      },

      vehicle: {
        name:          rental.vehicle_id.name,
        type:          rental.vehicle_id.type,
        fuel_type:     rental.vehicle_id.fuel_type,
        location:      rental.vehicle_id.location,
        price_per_hour: rental.vehicle_id.price_per_hour,
      },

      rental_details: {
        rental_id:             rental._id,
        start_time:            rental.start_time,
        expected_return_time:  rental.expected_return_time,
        actual_return_time:    rental.actual_return_time,
        duration_hours:        hours,
        status:                rental.status,
      },

      cost_breakdown: {
        base_cost:        `₹${rental.cost_breakdown.base_cost}`,
        surge_charge:     `₹${rental.cost_breakdown.surge_charge}`,
        discount_applied: `- ₹${rental.cost_breakdown.discount_amount}`,
        late_fee:         `₹${rental.cost_breakdown.late_fee}`,
        total_cost:       `₹${rental.total_cost}`,
      },

      payment: payment
        ? {
            payment_id:     payment._id,
            method:         payment.payment_method,
            status:         payment.payment_status,
            amount_paid:    `₹${payment.amount}`,
            paid_at:        payment.paid_at,
          }
        : { status: 'Not yet paid' },

      extensions: rental.extensions.length
        ? rental.extensions.map((ext) => ({
            extended_at:    ext.extended_at,
            hours_added:    ext.additional_hours,
            new_return:     ext.new_expected_return,
          }))
        : [],
    };

    return sendSuccess(res, invoice, 'Invoice generated successfully.');
  } catch (error) {
    console.error('getInvoice error:', error);
    return sendError(res, 'Failed to generate invoice.', 500);
  }
};

// ─── GET /api/admin/analytics ─────────────────────────────────────────────────

/**
 * Admin Analytics Dashboard
 * Uses MongoDB Aggregation Pipeline for performance.
 *
 * Returns:
 *  - Total revenue
 *  - Total rentals (by status)
 *  - Most rented vehicles
 *  - Top spending customers
 *  - Revenue by vehicle type
 */
const getAdminAnalytics = async (req, res) => {
  try {
    // ── 1. Total Revenue ─────────────────────────────────────────────────────
    const revenueAgg = await Rental.aggregate([
      { $match: { status: 'returned' } },
      { $group: { _id: null, totalRevenue: { $sum: '$total_cost' } } },
    ]);
    const totalRevenue = revenueAgg[0]?.totalRevenue || 0;

    // ── 2. Rentals by Status ──────────────────────────────────────────────────
    const rentalsByStatus = await Rental.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    // ── 3. Most Rented Vehicles (top 5) ──────────────────────────────────────
    const mostRented = await Vehicle.find()
      .sort({ totalRentals: -1 })
      .limit(5)
      .select('name type totalRentals totalRevenue price_per_hour location');

    // ── 4. Top Spending Customers (top 5) ─────────────────────────────────────
    const topCustomers = await Rental.aggregate([
      { $match: { status: 'returned' } },
      {
        $group: {
          _id:          '$user_id',
          totalSpent:   { $sum: '$total_cost' },
          rentalCount:  { $sum: 1 },
        },
      },
      { $sort: { totalSpent: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from:         'users',
          localField:   '_id',
          foreignField: '_id',
          as:           'user',
        },
      },
      { $unwind: '$user' },
      {
        $project: {
          name:        '$user.name',
          email:       '$user.email',
          totalSpent:  1,
          rentalCount: 1,
        },
      },
    ]);

    // ── 5. Revenue by Vehicle Type ────────────────────────────────────────────
    const revenueByType = await Rental.aggregate([
      { $match: { status: 'returned' } },
      {
        $lookup: {
          from:         'vehicles',
          localField:   'vehicle_id',
          foreignField: '_id',
          as:           'vehicle',
        },
      },
      { $unwind: '$vehicle' },
      {
        $group: {
          _id:     '$vehicle.type',
          revenue: { $sum: '$total_cost' },
          count:   { $sum: 1 },
        },
      },
    ]);

    // ── 6. Monthly Revenue Trend (last 6 months) ───────────────────────────────
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyRevenue = await Rental.aggregate([
      {
        $match: {
          status:    'returned',
          createdAt: { $gte: sixMonthsAgo },
        },
      },
      {
        $group: {
          _id: {
            year:  { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          revenue: { $sum: '$total_cost' },
          count:   { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    // ── 7. Platform Summary ───────────────────────────────────────────────────
    const totalUsers    = await User.countDocuments({ role: 'customer' });
    const totalVehicles = await Vehicle.countDocuments();
    const activeRentals = await Rental.countDocuments({ status: 'active' });

    return sendSuccess(
      res,
      {
        summary: {
          total_revenue:   `₹${totalRevenue}`,
          total_users:     totalUsers,
          total_vehicles:  totalVehicles,
          active_rentals:  activeRentals,
        },
        rentals_by_status: rentalsByStatus,
        most_rented_vehicles: mostRented,
        top_customers:        topCustomers,
        revenue_by_type:      revenueByType,
        monthly_trend:        monthlyRevenue,
      },
      'Analytics fetched successfully.'
    );
  } catch (error) {
    console.error('getAdminAnalytics error:', error);
    return sendError(res, 'Failed to fetch analytics.', 500);
  }
};

module.exports = { getInvoice, getAdminAnalytics };
