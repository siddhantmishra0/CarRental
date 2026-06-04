// models/User.js
// Mongoose schema for Users
// Stores credentials (password hashed), role, and tracks if user is first-time (for discount)

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [50, 'Name cannot exceed 50 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false, // Never return password in queries by default
    },
    role: {
      type: String,
      enum: ['customer', 'admin'],
      default: 'customer',
    },
    // Tracks whether this user has ever completed a rental (for first-time discount)
    hasRentedBefore: {
      type: Boolean,
      default: false,
    },
    // Total number of completed rentals (for admin analytics)
    totalRentals: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true, // Adds createdAt and updatedAt automatically
  }
);

// ─── Pre-save Hook: Hash Password ────────────────────────────────────────────
// Runs before every save(); only re-hashes if password field was modified
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  // Salt rounds = 12 gives a good security/performance balance
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// ─── Instance Method: Compare Passwords ──────────────────────────────────────
// Used during login to compare plaintext vs hashed password
userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
