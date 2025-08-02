/**
 * Script to create a test user account
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const connectDB = require('../config/database');

async function createTestUser() {
  try {
    console.log('Connecting to database...');
    await connectDB();
    
    // Check if test user already exists
    const testEmail = process.env.TEST_USER_EMAIL || 'user@example.com';
    const testPassword = process.env.TEST_USER_PASSWORD || 'user123';
    
    let testUser = await User.findOne({ email: testEmail });
    
    if (testUser) {
      console.log('Test user already exists, updating password...');
      testUser.password = testPassword;
      await testUser.save();
      console.log(`Test user updated: ${testEmail}`);
    } else {
      // Create new test user
      testUser = new User({
        name: 'Test User',
        email: testEmail,
        password: testPassword,
        role: 'user'
      });
      
      await testUser.save();
      console.log(`New test user created: ${testEmail}`);
    }
    
    console.log('\nRegular user credentials for testing:');
    console.log(`Email: ${testEmail}`);
    console.log(`Password: ${testPassword}`);
    console.log('\nYou can use these credentials to login as a regular user');
    
    // Disconnect from database
    await mongoose.disconnect();
    console.log('Database connection closed');
    
  } catch (error) {
    console.error('Error creating test user:', error);
  }
}

// Run the function
createTestUser();
