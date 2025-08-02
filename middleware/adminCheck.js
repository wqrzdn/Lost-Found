/**
 * Middleware to check if a user is an admin
 * Authentication check removed - now allows all users
 */

module.exports = function(req, res, next) {
  // Skip all authentication checks and proceed to next middleware
  console.log('Admin check bypassed - Authentication removed');
  next();
};
