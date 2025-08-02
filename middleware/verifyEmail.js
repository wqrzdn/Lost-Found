const User = require('../models/User');
const { generateOTP, sendOTPEmail } = require('../utils/emailUtils');

/**
 * Middleware to check if the user's email is verified
 * If not, it generates an OTP and redirects to the verification page
 */
const verifyEmail = async (req, res, next) => {
  try {
    // Skip verification for non-authenticated routes or if user is already verified
    if (!req.user || req.user.isVerified || req.user.googleId) {
      return next();
    }

    // Generate OTP for verification
    const otp = generateOTP();
    const otpExpiry = new Date();
    otpExpiry.setMinutes(otpExpiry.getMinutes() + parseInt(process.env.OTP_EXPIRY_MINUTES || 10));
    
    // Update user with new OTP
    req.user.otp = otp;
    req.user.otpExpiry = otpExpiry;
    await req.user.save();
    
    // Send OTP email
    await sendOTPEmail(req.user.email, otp, req.user.name, 'login');
    
    // Store the original URL to redirect back after verification
    req.session.returnTo = req.originalUrl;
    
    // Redirect to OTP verification page
    return res.render('auth/verify-otp', {
      email: req.user.email,
      purpose: 'login',
      error: 'Please verify your email before proceeding.'
    });
  } catch (error) {
    console.error('Email verification middleware error:', error);
    return next(error);
  }
};

module.exports = verifyEmail;
