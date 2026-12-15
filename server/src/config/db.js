const mongoose = require('mongoose');

/**
 * Connect to MongoDB and synchronize schema indexes across all models.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB connected: ${conn.connection.host}`);

    // Ensure all models are loaded before syncing indexes (including 2dsphere)
    require('../models/User');
    require('../models/ParkingSpot');
    require('../models/Booking');
    require('../models/Review');
    require('../models/Report');

    await mongoose.syncIndexes();
    console.log('Database indexes synced');
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;

