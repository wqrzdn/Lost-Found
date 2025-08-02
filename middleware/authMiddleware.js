/**
 * Authentication middleware for the Lost & Found application
 * Provides functions to protect routes and check user roles
 */

/**
 * Middleware to ensure a user is authenticated
 * If not authenticated, redirects to login page
 */
function requireAuth(req, res, next) {
  // Check if user is authenticated
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  
  // Store the URL the user was trying to access
  req.session.returnTo = req.originalUrl;
  
  // Flash a message and redirect to login
  if (req.flash) {
    req.flash('error', 'You must be logged in to access this page');
  }
  
  // Redirect to login page
  return res.redirect('/auth/login');
}

/**
 * Middleware to check if user has the required role
 * @param {string|string[]} roles - Role or array of roles allowed to access the route
 */
function checkRole(roles) {
  return (req, res, next) => {
    // First ensure the user is authenticated
    if (!req.isAuthenticated || !req.isAuthenticated()) {
      // Store the URL the user was trying to access
      req.session.returnTo = req.originalUrl;
      
      // Flash a message and redirect to login
      if (req.flash) {
        req.flash('error', 'You must be logged in to access this page');
      }
      
      // Redirect to login page
      return res.redirect('/auth/login');
    }
    
    // If roles is a string, convert to array
    const allowedRoles = Array.isArray(roles) ? roles : [roles];
    
    // Check if user has one of the required roles
    if (req.user && allowedRoles.includes(req.user.role)) {
      return next();
    }
    
    // User doesn't have the required role
    if (req.flash) {
      req.flash('error', 'You do not have permission to access this page');
    }
    
    // Redirect to home page or dashboard
    return res.redirect('/');
  };
}

module.exports = {
  requireAuth,
  checkRole
};
