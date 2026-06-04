// controllers/authController.js
// Handles User Registration and Login
// Returns JWT token on success

const { validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendSuccess, sendError } = require('../utils/apiResponse');

// ─── Helper: Generate JWT ──────────────────────────────────────────────────────

/**
 * Creates a signed JWT token containing the user's ID.
 * @param {string} userId - MongoDB ObjectId as string
 * @returns {string} signed JWT
 */
const generateToken = (userId) => {
  return jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

// ─── POST /api/auth/register ──────────────────────────────────────────────────

/**
 * Register a new user.
 * - Validates input fields
 * - Checks for duplicate email
 * - Hashes password (handled by User model pre-save hook)
 * - Returns JWT token
 */
const register = async (req, res) => {
  try {
    // Check for validation errors from express-validator
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return sendError(res, 'Validation failed', 400, errors.array());
    }

    const { name, email, password, role } = req.body;

    // Check if email already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return sendError(res, 'Email already registered. Please login.', 409);
    }

    // Create user — password is auto-hashed by the pre-save hook in User model
    const user = await User.create({
      name,
      email,
      password,
      // Only allow 'admin' role if explicitly provided (usually admin creates admin)
      role: role === 'admin' ? 'admin' : 'customer',
    });

    const token = generateToken(user._id);

    return sendSuccess(
      res,
      {
        user: {
          id:    user._id,
          name:  user.name,
          email: user.email,
          role:  user.role,
        },
        token,
      },
      'Registration successful!',
      201
    );
  } catch (error) {
    console.error('Register error:', error.message);
    return sendError(res, 'Server error during registration.', 500);
  }
};

// ─── POST /api/auth/login ─────────────────────────────────────────────────────

/**
 * Login an existing user.
 * - Validates input
 * - Finds user by email (with password included using +password)
 * - Compares passwords using bcrypt
 * - Returns JWT token
 */
const login = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return sendError(res, 'Validation failed', 400, errors.array());
    }

    const { email, password } = req.body;

    // Fetch user with password field (password has select:false in schema)
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) {
      return sendError(res, 'Invalid email or password.', 401);
    }

    // Compare provided password with stored hashed password
    const isPasswordCorrect = await user.comparePassword(password);
    if (!isPasswordCorrect) {
      return sendError(res, 'Invalid email or password.', 401);
    }

    const token = generateToken(user._id);

    return sendSuccess(
      res,
      {
        user: {
          id:    user._id,
          name:  user.name,
          email: user.email,
          role:  user.role,
        },
        token,
      },
      'Login successful!'
    );
  } catch (error) {
    console.error('Login error:', error.message);
    return sendError(res, 'Server error during login.', 500);
  }
};

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────

/**
 * Returns the currently logged-in user's profile.
 * Requires: protect middleware
 */
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    return sendSuccess(res, user, 'Profile fetched successfully.');
  } catch (error) {
    return sendError(res, 'Could not fetch profile.', 500);
  }
};

module.exports = { register, login, getMe };
