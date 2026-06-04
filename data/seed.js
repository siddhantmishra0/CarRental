// data/seed.js
// ============================================================
// Database Seeder Script
// Populates the database with initial vehicle and admin data.
//
// Usage:
//   node data/seed.js          → Insert sample data
//   node data/seed.js --clear  → Clear all data
// ============================================================

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const Vehicle = require('../models/Vehicle');
const User    = require('../models/User');
const Rental  = require('../models/Rental');
const Payment = require('../models/Payment');
const sampleData = require('./sampleData.json');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/vrms';

const seedDB = async () => {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // ── Optional: Clear existing data ─────────────────────────────────────────
    if (process.argv[2] === '--clear') {
      await Promise.all([
        Vehicle.deleteMany(),
        User.deleteMany(),
        Rental.deleteMany(),
        Payment.deleteMany(),
      ]);
      console.log('🗑️  All existing data cleared.\n');
      process.exit(0);
    }

    // ── Insert Vehicles ────────────────────────────────────────────────────────
    await Vehicle.deleteMany(); // Clear existing vehicles
    const vehicles = await Vehicle.insertMany(sampleData.vehicles);
    console.log(`✅ ${vehicles.length} vehicles inserted:`);
    vehicles.forEach((v) => console.log(`   - ${v.name} (${v.type}) @ ₹${v.price_per_hour}/hr`));

    // ── Insert Users ───────────────────────────────────────────────────────────
    await User.deleteMany(); // Clear existing users

    // Hash passwords before inserting
    const usersWithHashed = await Promise.all(
      sampleData.users.map(async (u) => ({
        ...u,
        password: await bcrypt.hash(u.password, 12),
      }))
    );

    const users = await User.insertMany(usersWithHashed);
    console.log(`\n✅ ${users.length} users inserted:`);
    users.forEach((u) => console.log(`   - ${u.name} (${u.role}) → ${u.email}`));

    console.log('\n🎉 Database seeded successfully!');
    console.log('\n📌 Test Credentials:');
    console.log('   Customer: rahul@example.com / password123');
    console.log('   Admin:    admin@vrms.com    / admin123');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed:', error.message);
    process.exit(1);
  }
};

seedDB();
