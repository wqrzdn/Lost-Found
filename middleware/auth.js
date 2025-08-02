const jwt = require('jsonwebtoken');
const User = require('../models/User');

module.exports = async (req, res, next) => {
  try {
    // Always clear locals.user initially to prevent stale user data
    res.locals.user = null;
    
    // Check for logout path - ensure no authentication happens during logout
    if (req.path === '/auth/logout') {
      console.log('Logout in progress, skipping authentication checks');
      req.user = null;
      return next();
    }
    
    // Check if the URL is the login page with logout status
    if (req.path === '/auth/login' && req.query.status === 'loggedout') {
      console.log('User was just logged out, skipping authentication');
      req.user = null;
      return next();
    }
    
    // If user is already authenticated via Passport (Google OAuth)
    if (req.isAuthenticated && req.isAuthenticated() && req.user) {
      // Double-check the user is still valid
      try {
        const freshUser = await User.findById(req.user._id).select('-password');
        if (freshUser) {
          // User is authenticated via Passport and still exists in DB
          res.locals.user = freshUser;
          req.user = freshUser;
          console.log(`User authenticated via Passport: ${freshUser.email} (${freshUser.role})`);
          return next();
        } else {
          // User no longer exists in DB, reset authentication
          console.log('User from session no longer exists in DB, clearing authentication');
          req.logout(function() {}); // Safely logout if user doesn't exist
          req.user = null;
          res.locals.user = null;
        }
      } catch (userErr) {
        console.error('Error verifying user from session:', userErr);
        // Continue to JWT check as fallback
      }
    }
    
    // Get token from cookies for JWT authentication
    const token = req.cookies.token;
    
    // Skip token verification if no token exists
    if (!token) {
      req.user = null;
      return next();
    }
    
    // Verify the token
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // Get user from database
      if (decoded && decoded.id) {
        const user = await User.findById(decoded.id).select('-password');
        
        if (user) {
          // Set user in both req and res.locals for consistent template access
          req.user = user;
          res.locals.user = user;
          
          console.log(`User authenticated via JWT: ${user.email} (${user.role})`);
        } else {
          // Token points to a user that no longer exists
          console.log('Token references non-existent user, clearing token');
          res.clearCookie('token', { path: '/', httpOnly: true });
          req.user = null;
        }
      }
    } catch (jwtErr) {
      // Invalid or expired token
      console.error('JWT verification failed:', jwtErr.message);
      res.clearCookie('token', { path: '/', httpOnly: true });
      req.user = null;
    }
    
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    // Ensure user data is cleared on errors
    req.user = null;
    res.locals.user = null;
    next();
  }
};