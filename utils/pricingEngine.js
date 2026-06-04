// utils/pricingEngine.js
// ============================================================
// VRMS Pricing Engine — Core Business Logic
// All billing calculations are centralized here for reusability.
// ============================================================

const Vehicle = require('../models/Vehicle');

// ─── Constants ────────────────────────────────────────────────────────────────

const LATE_FEE_RATES = {
  TIER_1: 50,  // ₹50/hr  → 0  to  2 hrs late
  TIER_2: 75,  // ₹75/hr  → 2  to  6 hrs late
  TIER_3: 100, // ₹100/hr → 6+ hrs late
};

const WEEKEND_SURGE_RATE    = 0.20; // +20% on Sat/Sun
const LOW_STOCK_SURGE_RATE  = 0.15; // +15% when fewer than 3 vehicles available
const LOW_STOCK_THRESHOLD   = 3;    // number of available vehicles that triggers surge

const FIRST_TIME_DISCOUNT   = 0.10; // 10% off for first-time renters
const LONG_RENTAL_DISCOUNT  = 0.05; // 5% off for rentals longer than 24 hours
const LONG_RENTAL_THRESHOLD = 24;   // hours

const MINIMUM_BOOKING_HOURS = 1;    // minimum chargeable hours

// ─── Helper: Calculate duration in hours ──────────────────────────────────────

/**
 * Returns the number of hours between two Date objects.
 * Always rounds UP to avoid undercharging partial hours.
 * @param {Date} start
 * @param {Date} end
 * @returns {number} hours (integer, minimum 1)
 */
const getHoursDiff = (start, end) => {
  const diffMs = new Date(end) - new Date(start);
  const diffHours = Math.ceil(diffMs / (1000 * 60 * 60)); // ceil = round up
  return Math.max(diffHours, MINIMUM_BOOKING_HOURS);
};

// ─── Helper: Check if a date falls on a weekend ───────────────────────────────

/**
 * Returns true if the given date is Saturday (6) or Sunday (0).
 * @param {Date} date
 * @returns {boolean}
 */
const isWeekend = (date) => {
  const day = new Date(date).getDay();
  return day === 0 || day === 6; // Sunday = 0, Saturday = 6
};

// ─── Helper: Calculate late fee ───────────────────────────────────────────────

/**
 * Tiered late fee calculation based on how many hours late the return is.
 *
 * Tier 1: 0–2 hrs   → ₹50/hr
 * Tier 2: 2–6 hrs   → ₹75/hr  (only the hours beyond 2)
 * Tier 3: > 6 hrs   → ₹100/hr (only the hours beyond 6)
 *
 * Special: If late > 24 hrs, charge a full extra day at vehicle's daily rate.
 *
 * @param {number} lateHours - how many hours past expected return
 * @param {number} pricePerHour - vehicle's hourly rate (for daily rate calc)
 * @returns {number} late fee in ₹
 */
const calculateLateFee = (lateHours, pricePerHour) => {
  if (lateHours <= 0) return 0;

  // Special case: more than 24 hours late → charge a full extra day
  if (lateHours > 24) {
    const extraDays = Math.ceil(lateHours / 24);
    return extraDays * pricePerHour * 24; // full daily rate per extra day
  }

  let fee = 0;

  // Tier 1: first 2 hours at ₹50/hr
  const tier1Hours = Math.min(lateHours, 2);
  fee += tier1Hours * LATE_FEE_RATES.TIER_1;

  // Tier 2: hours 2 to 6 at ₹75/hr
  if (lateHours > 2) {
    const tier2Hours = Math.min(lateHours - 2, 4); // max 4 hours in this tier
    fee += tier2Hours * LATE_FEE_RATES.TIER_2;
  }

  // Tier 3: hours beyond 6 at ₹100/hr
  if (lateHours > 6) {
    const tier3Hours = lateHours - 6;
    fee += tier3Hours * LATE_FEE_RATES.TIER_3;
  }

  return Math.round(fee);
};

// ─── Helper: Count available vehicles of a type ───────────────────────────────

/**
 * Counts how many vehicles of the given type are currently available.
 * Used to decide if low-stock surge pricing applies.
 * @param {string} vehicleType - 'car' or 'bike'
 * @returns {Promise<number>}
 */
const countAvailableVehicles = async (vehicleType) => {
  return await Vehicle.countDocuments({
    type: vehicleType,
    availability_status: true,
  });
};

// ─── Main: Calculate Full Billing ─────────────────────────────────────────────

/**
 * Computes the full cost of a rental including:
 *  - Base cost (hourly rate × duration)
 *  - Weekend surge (+20%)
 *  - Low-stock surge (+15%)
 *  - First-time user discount (−10%)
 *  - Long rental discount (−5% if > 24 hrs)
 *  - Late fee (tiered)
 *
 * @param {Object} params
 * @param {number}  params.pricePerHour    - vehicle's hourly rate
 * @param {string}  params.vehicleType     - 'car' or 'bike' (for stock check)
 * @param {Date}    params.startTime       - when rental started
 * @param {Date}    params.expectedReturn  - originally agreed return time
 * @param {Date}    params.actualReturn    - when vehicle was actually returned
 * @param {boolean} params.isFirstTimeUser - whether user has rented before
 * @returns {Promise<Object>} complete cost breakdown + final total
 */
const calculateBilling = async ({
  pricePerHour,
  vehicleType,
  startTime,
  expectedReturn,
  actualReturn,
  isFirstTimeUser,
}) => {
  // Step 1: Determine the chargeable duration
  // If user returns BEFORE expected time, we still charge for expected duration (min booking)
  const chargeableEnd  = actualReturn > expectedReturn ? actualReturn : expectedReturn;
  const bookedHours    = getHoursDiff(startTime, expectedReturn);   // planned hours
  const totalHours     = getHoursDiff(startTime, chargeableEnd);    // actual chargeable hours
  const lateHours      = getHoursDiff(expectedReturn, actualReturn) - MINIMUM_BOOKING_HOURS;
  const isLate         = new Date(actualReturn) > new Date(expectedReturn);
  const actualLateHours = isLate ? Math.max(0, getHoursDiff(expectedReturn, actualReturn)) : 0;

  // Step 2: Base cost (always use booked hours or actual, whichever is greater)
  let baseCost = pricePerHour * totalHours;

  // Step 3: Surge charges (applied to base cost)
  let surgeCharge = 0;
  const weekendSurge   = isWeekend(startTime) ? baseCost * WEEKEND_SURGE_RATE : 0;
  const availableCount = await countAvailableVehicles(vehicleType);
  const stockSurge     = availableCount < LOW_STOCK_THRESHOLD ? baseCost * LOW_STOCK_SURGE_RATE : 0;
  surgeCharge = Math.round(weekendSurge + stockSurge);

  // Step 4: Discounts (applied to subtotal after surge)
  let discountAmount = 0;
  const subtotal = baseCost + surgeCharge;

  if (isFirstTimeUser) {
    discountAmount += subtotal * FIRST_TIME_DISCOUNT; // 10% off
  }
  if (bookedHours > LONG_RENTAL_THRESHOLD) {
    discountAmount += subtotal * LONG_RENTAL_DISCOUNT; // 5% off for > 24hr rentals
  }
  discountAmount = Math.round(discountAmount);

  // Step 5: Late fee (applied after discounts)
  const lateFee = calculateLateFee(actualLateHours, pricePerHour);

  // Step 6: Final total
  const total = Math.round(subtotal - discountAmount + lateFee);

  return {
    base_cost:       Math.round(baseCost),
    surge_charge:    surgeCharge,
    discount_amount: discountAmount,
    late_fee:        lateFee,
    total_cost:      Math.max(total, 0), // never negative

    // Extra metadata for invoice display
    meta: {
      booked_hours:     bookedHours,
      total_hours:      totalHours,
      late_hours:       actualLateHours,
      is_weekend:       isWeekend(startTime),
      available_stock:  availableCount,
      surge_applied:    surgeCharge > 0,
      discount_applied: discountAmount > 0,
    },
  };
};

// ─── Cancellation Refund Logic ────────────────────────────────────────────────

/**
 * Calculates refund amount based on how early the user cancels.
 *
 * Policy:
 *  - Cancel > 12 hrs before start → 90% refund
 *  - Cancel 6–12 hrs before start → 50% refund
 *  - Cancel < 6 hrs before start  → No refund
 *
 * @param {number} amountPaid     - original payment amount
 * @param {Date}   startTime      - rental start time
 * @param {Date}   cancelledAt    - when the cancellation was requested
 * @returns {{ refundAmount: number, refundPercent: number, policy: string }}
 */
const calculateCancellationRefund = (amountPaid, startTime, cancelledAt) => {
  const hoursBeforeStart = getHoursDiff(cancelledAt, startTime);

  if (hoursBeforeStart > 12) {
    return {
      refundAmount:  Math.round(amountPaid * 0.9),
      refundPercent: 90,
      policy:        'Cancelled more than 12 hours before start — 90% refund',
    };
  } else if (hoursBeforeStart >= 6) {
    return {
      refundAmount:  Math.round(amountPaid * 0.5),
      refundPercent: 50,
      policy:        'Cancelled 6–12 hours before start — 50% refund',
    };
  } else {
    return {
      refundAmount:  0,
      refundPercent: 0,
      policy:        'Cancelled less than 6 hours before start — No refund',
    };
  }
};

// ─── Quick Quote: Estimate Cost Before Booking ────────────────────────────────

/**
 * Gives a preliminary cost estimate without needing actual return time.
 * Used before confirming a rental so the user knows expected cost.
 *
 * @param {number} pricePerHour
 * @param {string} vehicleType
 * @param {Date}   startTime
 * @param {Date}   expectedReturn
 * @param {boolean} isFirstTimeUser
 * @returns {Promise<Object>}
 */
const getQuote = async ({
  pricePerHour,
  vehicleType,
  startTime,
  expectedReturn,
  isFirstTimeUser,
}) => {
  return await calculateBilling({
    pricePerHour,
    vehicleType,
    startTime,
    expectedReturn,
    actualReturn: expectedReturn, // Assume on-time return for quote
    isFirstTimeUser,
  });
};

module.exports = {
  calculateBilling,
  calculateLateFee,
  calculateCancellationRefund,
  getQuote,
  getHoursDiff,
  isWeekend,
};
