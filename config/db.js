// config/db.js
// Handles MongoDB connection using Mongoose
// Uses environment variable for connection string to keep credentials out of source code

const mongoose = require('mongoose');

/**
 * Connects to MongoDB using the URI from environment variables.
 * Exits the process if connection fails (fail-fast approach for production).
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    process.exit(1); // Exit process with failure (so PM2/Docker can restart)
  }
};

module.exports = connectDB;
