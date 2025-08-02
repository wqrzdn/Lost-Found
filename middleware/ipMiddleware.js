/**
 * IP address capture middleware
 * Ensures IP addresses are properly captured in cloud environments like Render
 */

const ipMiddleware = (req, res, next) => {
  // Extract IP from various headers and fallbacks
  req.clientIp = req.headers['x-forwarded-for'] || 
                req.headers['x-real-ip'] || 
                req.ip || 
                req.connection.remoteAddress || 
                'unknown';
  
  // Clean up x-forwarded-for if it contains multiple IPs (common in proxy chains)
  if (req.clientIp && req.clientIp.includes(',')) {
    req.clientIp = req.clientIp.split(',')[0].trim();
  }
  
  // Log the captured IP for debugging
  console.log(`IP Middleware - Captured client IP: ${req.clientIp} for route: ${req.originalUrl}`);
  
  next();
};

module.exports = ipMiddleware;
