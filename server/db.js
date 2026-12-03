const mongoose = require('mongoose');

/**
 * Connect to MongoDB at boot. Bookings and discount claims are stored here,
 * so they survive server restarts (the old in-memory object didn't).
 */
async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/airpeace1';
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log(
      `🗄️  MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`
    );
    return true;
  } catch (err) {
    console.error(`❌ MongoDB connection failed: ${err.message}`);
    console.error('   Start MongoDB ("sudo systemctl start mongod") or check MONGODB_URI in .env');
    return false;
  }
}

module.exports = connectDB;
