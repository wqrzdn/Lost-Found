/**
 * Middleware to protect routes that require authentication
 * Redirects to the login page if a user is not authenticated
 */
const User = require('../models/User');

module.exports = async (req, res, next) => {
  // First, check for session/cookie tampering
  const token = req.cookies.token;
  const hasPassportSession = req.isAuthenticated && req.isAuthenticated();
  
  // Double-check if we have req.user object but no valid authentication method
  if (req.user && !token && !hasPassportSession) {
    console.log('Suspicious auth state: User object exists but no valid auth token or session');
    req.user = null;
    res.locals.user = null;
  }
  
  // Check if user is authenticated (exists and has an id)
  if (!req.user || !req.user._id) {
    console.log('Access denied: No authenticated user');
    
    // Clear any problematic authentication data
    res.clearCookie('token', { path: '/', httpOnly: true });
    res.clearCookie('lostandfound_session', { path: '/', httpOnly: true });
    
    // Store the original URL they were trying to access for redirect after login
    if (req.session) {
      req.session.returnTo = req.originalUrl;
    }
    
    // Add a flash message about required login
    if (req.flash) {
      req.flash('error', 'Login required to access this page');
    }
    
    // Redirect to login page
    return res.redirect('/auth/login');
  }
  
  // Extra verification: Check if user still exists in DB (could have been deleted)
  try {
    const userExists = await User.findById(req.user._id);
    if (!userExists) {
      console.log('User no longer exists in database, forcing logout');
      // Clear authentication data
      res.clearCookie('token', { path: '/', httpOnly: true });
      res.clearCookie('lostandfound_session', { path: '/', httpOnly: true });
      
      if (req.logout && typeof req.logout === 'function') {
        req.logout(function() {});
      }
      
      if (req.flash) {
        req.flash('error', 'Your session has expired. Please log in again.');
      }
      
      return res.redirect('/auth/login');
    }
  } catch (err) {
    console.error('Error verifying user in requireAuth middleware:', err);
    // Continue to next middleware - the auth middleware already verified the user
  }
  
  // User is authenticated, proceed to next middleware
  console.log(`Authorized access: ${req.user.email} accessing ${req.originalUrl}`);
  next();
};
