/**
 * Middleware to handle Google authentication integration with existing JWT auth
 * This ensures that users authenticated via Google can still use the app's JWT-based system
 */
const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async (req, res, next) => {
  try {
    // Skip token generation on logout path
    if (req.path === '/auth/logout') {
      console.log('Skipping token generation on logout path');
      return next();
    }
    
    // Skip token generation on login page with loggedout status
    if (req.path === '/auth/login' && req.query.status === 'loggedout') {
      console.log('User was just logged out, skipping token generation');
      return next();
    }
    
    // If user is already authenticated via Passport (Google OAuth)
    if (req.isAuthenticated && req.isAuthenticated() && req.user && !req.cookies.token) {
      // Verify user still exists in database
      const userExists = await User.findById(req.user._id).select('_id');
      if (!userExists) {
        console.log('User from passport session not found in database, skipping token generation');
        return next();
      }
      
      console.log('User authenticated via Google, creating JWT token for:', req.user.email);
      
      // Create JWT token for the authenticated user with shorter expiry
      const token = jwt.sign(
        { id: req.user._id, authTime: new Date().getTime() },
        process.env.JWT_SECRET || 'change-this-secret-in-production',
        { expiresIn: '12h' } // Reduced from 24h to 12h for security
      );
      
      // Set cookie with token and secure attributes
      res.cookie('token', token, {
        httpOnly: true,
        maxAge: 12 * 60 * 60 * 1000, // 12 hours
        path: '/', // Ensure cookie is available across the site
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax' // Prevents CSRF attacks
      });
      
      // Update last login timestamp if the method exists
      if (typeof req.user.updateLoginTimestamp === 'function') {
        await req.user.updateLoginTimestamp();
      }
      
      // Update IP address
      if (req.clientIp) {
        req.user.ipAddress = req.clientIp;
        await req.user.save();
      }
    }
    
    next();
  } catch (err) {
    console.error('Google auth handler middleware error:', err);
    // Don't let errors block the request
    next();
  }
};
