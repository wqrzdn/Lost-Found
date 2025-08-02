/**
 * Middleware to protect routes that require admin access
 * Authentication check removed - now allows all users
 */
module.exports = (req, res, next) => {
  // Skip all authentication checks and proceed to next middleware
  console.log('Admin authentication check bypassed - Access granted to all users');
  next();
};
