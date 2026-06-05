const express = require('express');
const cors    = require('cors');
const morgan  = require('morgan');
const path    = require('path');
require('dotenv').config();

const connectDB = require('./config/db');

const authRoutes    = require('./routes/authRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');
const rentalRoutes  = require('./routes/rentalRoutes');
const billingRoutes = require('./routes/billingRoutes');

connectDB();

const app = express();

app.use(cors());

app.use(express.json());

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth',     authRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/rentals',  rentalRoutes);
app.use('/api/billing',  billingRoutes);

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

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found.`,
  });
});

app.use((err, req, res, next) => {
  console.error('💥 Unhandled Error:', err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 VRMS Server running on http://localhost:${PORT}`);
  console.log(`📂 Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app;
