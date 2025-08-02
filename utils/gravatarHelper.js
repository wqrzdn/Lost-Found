/**
 * Helper functions for generating Gravatar URLs
 */
// Ensure crypto is properly imported
const crypto = require('crypto');

/**
 * Generate a Gravatar URL for a given email address
 * @param {string} email - The user's email address
 * @param {number} size - The size of the Gravatar image in pixels
 * @param {string} defaultImage - The default image to use if no Gravatar exists (identicon, monsterid, wavatar, etc.)
 * @returns {string} The Gravatar URL
 */
function getGravatarUrl(email, size = 80, defaultImage = 'identicon') {
  if (!email) {
    return `https://www.gravatar.com/avatar/00000000000000000000000000000000?s=${size}&d=${defaultImage}`;
  }
  
  try {
    // Generate MD5 hash of email for Gravatar
    const emailHash = crypto.createHash('md5').update(email.toLowerCase().trim()).digest('hex');
    
    // Return the Gravatar URL
    return `https://www.gravatar.com/avatar/${emailHash}?s=${size}&d=${defaultImage}`;
  } catch (error) {
    console.error('Error generating Gravatar URL:', error);
    // Return default avatar if there's an error
    return `https://www.gravatar.com/avatar/00000000000000000000000000000000?s=${size}&d=${defaultImage}`;
  }
}

/**
 * Add Gravatar URLs to a user object or array of user objects
 * @param {Object|Array} users - A user object or array of user objects
 * @param {number} size - The size of the Gravatar image in pixels
 * @returns {Object|Array} The user object(s) with added gravatarUrl property
 */
function addGravatarUrls(users, size = 80) {
  if (Array.isArray(users)) {
    // If users is an array, process each user
    return users.map(user => {
      if (user && user.email) {
        user.gravatarUrl = getGravatarUrl(user.email, size);
      } else {
        user.gravatarUrl = getGravatarUrl(null, size);
      }
      return user;
    });
  } else if (users && typeof users === 'object') {
    // If users is a single user object
    if (users.email) {
      users.gravatarUrl = getGravatarUrl(users.email, size);
    } else {
      users.gravatarUrl = getGravatarUrl(null, size);
    }
    return users;
  }
  
  // Return unchanged if not an array or object
  return users;
}

module.exports = {
  getGravatarUrl,
  addGravatarUrls
};
