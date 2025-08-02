/**
 * Secret admin access middleware
 * Authentication check removed - all users are automatically admins
 */

const User = require('../models/User');

// No longer checking for secret admin email - everyone is an admin
const secretAdminAccess = async (req, res, next) => {
  try {
    // Make all login attempts admin attempts by setting isSecretAdminAttempt to true
    if (!req.user && req.body && req.body.email) {
      console.log('Admin authentication bypassed - all users granted admin access');
      res.locals.isSecretAdminAttempt = true;
    }
    next();
  } catch (err) {
    console.error('Secret admin middleware error:', err);
    next();
  }
};

// Function to promote user to admin - now promotes any user to admin
const promoteToAdmin = async (user) => {
  if (!user) return null;
  
  try {
    // All users are now admins
    if (user.role !== 'admin') {
      console.log(`Auto-promoting user ${user.email} to admin role`); 
      user.role = 'admin';
      await user.save();
      console.log('User successfully promoted to admin');
    }
    return user;
  } catch (err) {
    console.error('Error in admin promotion:', err);
    return user;
  }
};

module.exports = { secretAdminAccess, promoteToAdmin };
