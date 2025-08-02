/**
 * Script to update admin password
 * Run this script with: node updateAdminPassword.js
 */

const mongoose = require('mongoose');
const User = require('./models/User');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

// Connect to MongoDB
const connectDB = async () => {
  try {
    const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
    const conn = await mongoose.connect(uri);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (err) {
    console.error(`Error connecting to MongoDB: ${err.message}`);
    process.exit(1);
  }
};

const updateAdminPassword = async () => {
  try {
    // Connect to the database
    await connectDB();
    
    // Find the admin user
    const adminEmail = process.env.SECRET_ADMIN_EMAIL || 'admin@lostandfound.com';
    const adminUser = await User.findOne({ email: adminEmail });
    
    if (!adminUser) {
      console.error('Admin user not found!');
      process.exit(1);
    }
    
    console.log(`Found admin user: ${adminUser.email}`);
    
    // Update the password
    const newPassword = process.env.ADMIN_PASSWORD || 'admin123@#!';
    adminUser.password = newPassword;
    
    // Save the user - the pre-save hook in the User model will hash the password
    await adminUser.save();
    
    console.log('Admin password has been updated successfully!');
    console.log('New password from environment variable');
    
    // Disconnect from the database
    await mongoose.disconnect();
    console.log('Database connection closed');
    
    process.exit(0);
  } catch (error) {
    console.error('Error updating admin password:', error);
    process.exit(1);
  }
};

// Run the function
updateAdminPassword();
