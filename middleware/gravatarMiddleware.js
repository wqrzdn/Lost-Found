/**
 * Middleware to add Gravatar functionality to routes
 */
const { getGravatarUrl } = require('../utils/gravatarHelper');

/**
 * Middleware to add Gravatar URL to the user object in res.locals
 * This ensures that any view that uses res.locals.user will have access to the gravatarUrl
 */
function addGravatarToLocals(req, res, next) {
  // If user is authenticated
  if (req.user) {
    // Generate the Gravatar URL and add it to res.locals
    const emailHash = req.user.email ? 
      require('crypto').createHash('md5').update(req.user.email.toLowerCase().trim()).digest('hex') 
      : '';
    
    // Add the emailHash to res.locals for use in templates
    res.locals.emailHash = emailHash;
    
    // Add the Gravatar URL to res.locals for use in templates
    res.locals.gravatarUrl = getGravatarUrl(req.user.email, 150);
  }
  
  next();
}

module.exports = {
  addGravatarToLocals
};
