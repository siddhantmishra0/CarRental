// server.js
// ============================================================
// VRMS — Vehicle Rental Management System
// Main Express Server Entry Point
// ============================================================

const express = require('express');
const cors    = require('cors');
const morgan  = require('morgan');
const path    = require('path');
require('dotenv').config();

const connectDB = require('./config/db');

// ─── Import Routes ────────────────────────────────────────────────────────────
const authRoutes    = require('./routes/authRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');
const rentalRoutes  = require('./routes/rentalRoutes');
const billingRoutes = require('./routes/billingRoutes');

// ─── Connect to Database ──────────────────────────────────────────────────────
connectDB();

// ─── Create Express App ───────────────────────────────────────────────────────
const app = express();

// ─── Global Middleware ────────────────────────────────────────────────────────

// CORS: Allow cross-origin requests (adjust origins for production)
app.use(cors());

// Body Parser: Parse incoming JSON request bodies
app.use(express.json());

// Morgan Logger: Log HTTP requests in development
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// ─── Serve Frontend (Static Files) ───────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));

// ─── API Routes ───────────────────────────────────────────────────────────────
//
// Base URL structure:
//  /api/auth       → Register, Login, Profile
//  /api/vehicles   → Browse and manage vehicle fleet
//  /api/rentals    → Book, return, extend, cancel rentals
//  /api/billing    → Invoices and analytics

app.use('/api/auth',     authRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/rentals',  rentalRoutes);
app.use('/api/billing',  billingRoutes);

// ─── Root Health Check ────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: '🚗 VRMS API is running!',
    version: '1.0.0',
    endpoints: {
      auth:     '/api/auth',
      vehicles: '/api/vehicles',
      rentals:  '/api/rentals',
      billing:  '/api/billing',
    },
  });
});

// ─── 404 Handler ─────────────────────────────────────────────────────────────
// Catches all unmatched routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found.`,
  });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
// Catches errors passed via next(error) from any middleware/controller
app.use((err, req, res, next) => {
  console.error('💥 Unhandled Error:', err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 VRMS Server running on http://localhost:${PORT}`);
  console.log(`📂 Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app; // Export for testing
