const express = require('express');
const router = express.Router();
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const passport = require('passport');
const { generateOTP, sendOTPEmail } = require('../utils/emailUtils');

// Display login page
router.get('/login', (req, res) => {
  // If user is already logged in, redirect to home page
  if (req.isAuthenticated && req.isAuthenticated()) {
    console.log('User already authenticated, redirecting to home');
    return res.redirect('/home');
  }
  
  let successMessage = null;
  
  // Check for status parameters
  if (req.query.status === 'loggedout') {
    successMessage = 'You have been successfully logged out';
  }
  
  // Get redirect URL from query parameter or default to home
  const redirectTo = req.query.redirect || '/home';
  
  res.render('auth/login', { 
    layout: 'layout_new', // Explicitly set the layout
    user: null, // Explicitly set user to null for login page
    success: successMessage,
    error: null,
    redirectTo,
    title: 'Login - Lost & Found'
  });
});

// Error handler for authentication failures
const handleAuthError = (err, req, res, next) => {
  console.error('Authentication error:', err);
  req.flash('error', `Authentication failed: ${err.message || 'Unknown error'}`);
  res.redirect('/auth/login');
};

// Google OAuth Login Route
router.get('/google', (req, res, next) => {
  // Store the return URL in session if provided
  if (req.query.returnTo) {
    req.session.returnTo = req.query.returnTo;
    console.log('Storing return URL for after auth:', req.query.returnTo);
  }
  
  passport.authenticate('google', { 
    scope: ['profile', 'email'] 
  })(req, res, next);
});

// Google OAuth Callback Route
router.get('/google/callback', 
  passport.authenticate('google', { 
    failureRedirect: '/auth/login',
    failureFlash: true,
    session: true, // Ensure session is enabled
    failWithError: true // Enable detailed error handling
  }),
  handleAuthError, // Add our custom error handler
  async (req, res) => {
    try {
      // Ensure user is properly set in the session
      if (!req.user) {
        console.error('User not set in session after Google authentication');
        req.flash('error', 'Authentication failed. Please try again.');
        return res.redirect('/auth/login');
      }

      console.log('Google authentication successful for user:', req.user.email);
      
      // Create JWT token for the authenticated user
      const token = jwt.sign(
        { id: req.user._id },
        process.env.JWT_SECRET || 'change-this-secret-in-production',
        { expiresIn: '24h' }
      );
      
      // Set cookie with token
      res.cookie('token', token, {
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        path: '/' // Ensure cookie is available across the site
      });
      
      // Update last login timestamp and IP address if the method exists
      if (typeof req.user.updateLoginTimestamp === 'function') {
        await req.user.updateLoginTimestamp();
      }
      
      // Update IP address using our IP middleware
      req.user.ipAddress = req.clientIp || 'unknown';
      await req.user.save();
      
      // Mark Google users as verified automatically
      if (req.user.googleId && !req.user.isVerified) {
        req.user.isVerified = true;
        await req.user.save();
        console.log('Google user marked as verified:', req.user.email);
      }
      
      // Success message and redirect based on role
      console.log('Google login successful for:', req.user.email, 'Role:', req.user.role);
      
      // Redirect to the appropriate page based on user role
      if (req.user.role === 'admin') {
        req.flash('success', 'Welcome to Admin Dashboard');
        return res.redirect('/admin/dashboard');
      } else {
        // Check if there was a return URL stored in the session
        const returnTo = req.session.returnTo || '/dashboard';
        delete req.session.returnTo;
        
        req.flash('success', 'Login successful! Welcome back.');
        return res.redirect(returnTo);
      }
    } catch (err) {
      console.error('Google callback route error:', err);
      req.flash('error', 'An error occurred during Google login');
      res.redirect('/auth/login');
    }
  }
);

// Display register page
router.get('/register', (req, res) => {
  res.render('auth/register');
});

// Register route
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    
    console.log('Registration attempt:', { name, email, phone }); // Debug log
    
    // Check if user exists
    let user = await User.findOne({ email });
    if (user) {
      return res.status(400).render('auth/register', { 
        error: 'User already exists' 
      });
    }
    
    // Generate OTP
    const otp = generateOTP();
    const otpExpiry = new Date();
    otpExpiry.setMinutes(otpExpiry.getMinutes() + parseInt(process.env.OTP_EXPIRY_MINUTES || 10));
    
    // Create new user
    user = new User({
      name,
      email,
      password,
      phone: phone || '',
      ipAddress: req.clientIp || 'unknown',
      otp,
      otpExpiry,
      isVerified: false
    });
    
    await user.save();
    
    // Send OTP email
    const emailSent = await sendOTPEmail(email, otp, name, 'registration');
    
    if (!emailSent) {
      console.error('Failed to send OTP email');
      req.flash('error', 'Registration successful but failed to send verification email. Please contact support.');
      return res.redirect('/auth/login');
    }
    
    // Redirect to OTP verification page
    res.render('auth/verify-otp', {
      email,
      purpose: 'registration',
      success: 'Registration initiated! Please verify your email to complete the process.'
    });
  } catch (err) {
    console.error(err);
    res.status(500).render('error', { 
      message: 'Server error', 
      error: err 
    });
  }
});

// Login route
router.post('/login', async (req, res, next) => {
  try {
    const { email, password, redirectTo } = req.body;
    
    console.log('Login attempt for:', email);
    
    // Basic validation
    if (!email || !password) {
      req.flash('error', 'Please provide email and password');
      return res.render('auth/login', { error: 'Please provide email and password', redirectTo });
    }
    
    // Find user
    const user = await User.findOne({ email });
    if (!user) {
      console.log('Login failed: User not found -', email);
      req.flash('error', 'Invalid credentials');
      return res.render('auth/login', { error: 'Invalid credentials', redirectTo });
    }
    
    // Check password - Using try/catch for robust error handling
    let isMatch = false;
    try {
      isMatch = await user.matchPassword(password);
    } catch (err) {
      console.error('Password verification error:', err.message);
      req.flash('error', 'Authentication error');
      return res.render('auth/login', { error: 'Authentication error', redirectTo });
    }
    
    if (!isMatch) {
      console.log('Login failed: Invalid password for', email);
      req.flash('error', 'Invalid credentials');
      return res.render('auth/login', { error: 'Invalid credentials', redirectTo });
    }
    
    // Verification check bypassed - automatically mark user as verified if not already
    if (!user.isVerified) {
      console.log('Automatically verifying user:', email);
      user.isVerified = true;
      await user.save();
    }
    
    // Use passport to login and establish the session properly
    req.login(user, async (err) => {
      if (err) {
        console.error('Passport login error:', err);
        req.flash('error', 'Authentication error');
        return res.render('auth/login', { error: 'Authentication error', redirectTo });
      }
      
      // Simple log of successful login
      console.log('User authenticated successfully:', user.email);
      
      // Authentication successful - create token
      const token = jwt.sign(
        { id: user._id },
        process.env.JWT_SECRET || 'change-this-secret-in-production',
        { expiresIn: '24h' }
      );
      
      // Set cookie with token
      res.cookie('token', token, {
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        path: '/' // Ensure cookie is available across the site
      });
      
      // Update last login timestamp and IP address if the method exists
      if (typeof user.updateLoginTimestamp === 'function') {
        await user.updateLoginTimestamp();
      }
      
      // Update IP address using our IP middleware
      user.ipAddress = req.clientIp || 'unknown';
      await user.save();
      
      // Success message and redirect based on role
      console.log('Login successful for:', user.email, 'Role:', user.role);
      
      if (user.role === 'admin') {
        // Admin users still see dashboard welcome message
        req.flash('success', 'Welcome to Admin Dashboard');
        return res.redirect('/admin/dashboard');
      } else {
        // Removed success flash message for regular users as requested
        // Just redirect without showing any message
        return res.redirect(redirectTo || '/home');
      }
    });
  } catch (err) {
    console.error('Login route error:', err);
    console.error('Error details:', err.stack);
    // Provide more specific error messages based on the type of error
    if (err.name === 'ValidationError') {
      req.flash('error', 'Invalid data provided: ' + err.message);
      return res.render('auth/login', { error: 'Invalid data provided', redirectTo });
    } else if (err.name === 'MongoError' || err.name === 'MongoServerError') {
      req.flash('error', 'Database connection issue. Please try again later.');
      return res.render('auth/login', { error: 'Database connection issue', redirectTo });
    } else {
      // For any other errors, log detailed info but show a generic message to user
      req.flash('error', 'An error occurred during login');
      return res.render('auth/login', { error: 'Authentication error: ' + (process.env.NODE_ENV === 'development' ? err.message : 'Please try again'), redirectTo });
    }
  }
});

// Logout route - handles both JWT and Passport authentication
router.get('/logout', (req, res) => {
  try {
    // Get user info for logging before logout
    const userEmail = req.user ? req.user.email : 'Unknown user';
    console.log(`Logging out user: ${userEmail}`);
    
    // 1. Clear all cookies that might be related to authentication
    res.clearCookie('token', {
      path: '/',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production'
    });
    
    // Also clear the session cookie
    res.clearCookie('lostandfound_session', {
      path: '/',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production'
    });
    
    // 2. Destroy the session completely (more reliable than req.session = null)
    if (req.session) {
      console.log('Destroying session...');
      req.session.destroy(err => {
        if (err) {
          console.error('Error destroying session:', err);
        } else {
          console.log('Session destroyed successfully');
        }
      });
    }

    // 3. Handle Passport logout with a safe approach
    if (req.logout && typeof req.logout === 'function') {
      try {
        // For Passport v0.6.0 and newer that requires a callback
        req.logout(function(err) {
          if (err) {
            console.error('Error during passport logout:', err);
          } else {
            console.log('Passport logout completed successfully');
          }
        });
      } catch (logoutErr) {
        console.error('Error during modern passport logout:', logoutErr);
        // For older Passport versions or if callback approach fails
        try {
          req.logout();
          console.log('Legacy passport logout completed');
        } catch (legacyErr) {
          console.error('Could not perform passport logout:', legacyErr);
        }
      }
    }

    // Clear user object explicitly
    req.user = null;

    // 4. Log and redirect to landing page instead of login page
    console.log(`User logged out successfully: ${userEmail}`);
    return res.redirect('/?status=loggedout');
  } catch (error) {
    console.error('Logout error:', error);
    // Even if there's an error, still try to redirect the user to the landing page
    return res.redirect('/');
  }
});

// OTP Verification route
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp, purpose, redirectTo } = req.body;
    
    console.log('OTP verification attempt:', { email, purpose });
    
    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      console.log('OTP verification failed: User not found -', email);
      return res.render('auth/verify-otp', {
        email,
        purpose,
        redirectTo,
        error: 'User not found'
      });
    }
    
    // Check if OTP is valid and not expired
    if (!user.otp || user.otp !== otp) {
      console.log('OTP verification failed: Invalid OTP for', email, 'Provided:', otp, 'Stored:', user.otp);
      return res.render('auth/verify-otp', {
        email,
        purpose,
        redirectTo,
        error: 'Invalid verification code'
      });
    }
    
    // Check if OTP is expired
    if (!user.otpExpiry || new Date() > new Date(user.otpExpiry)) {
      console.log('OTP verification failed: Expired OTP for', email, 'Expiry time:', user.otpExpiry);
      // Generate new OTP for convenience
      const newOtp = generateOTP();
      const otpExpiry = new Date();
      otpExpiry.setMinutes(otpExpiry.getMinutes() + parseInt(process.env.OTP_EXPIRY_MINUTES || 10));
      
      user.otp = newOtp;
      user.otpExpiry = otpExpiry;
      await user.save();
      
      // Send new OTP email
      await sendOTPEmail(email, newOtp, user.name, purpose);
      
      return res.render('auth/verify-otp', {
        email,
        purpose,
        redirectTo,
        error: 'Verification code has expired. A new code has been sent to your email.'
      });
    }
    
    // Mark user as verified
    user.isVerified = true;
    user.otp = undefined;
    user.otpExpiry = undefined;
    await user.save();
    
    console.log('Email verified successfully for:', email);
    
    // Handle different verification purposes
    if (purpose === 'registration') {
      req.flash('success', 'Email verified successfully! Please log in with your credentials.');
      return res.redirect('/auth/login');
    } else if (purpose === 'login') {
      // Create and set JWT token
      const token = jwt.sign(
        { id: user._id },
        process.env.JWT_SECRET || 'change-this-secret-in-production',
        { expiresIn: '24h' }
      );
      
      // Set cookie with token
      res.cookie('token', token, {
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        path: '/' // Ensure cookie is available across the site
      });
      
      // Update last login timestamp
      if (typeof user.updateLoginTimestamp === 'function') {
        await user.updateLoginTimestamp();
      }
      
      // Update IP address
      user.ipAddress = req.clientIp || 'unknown';
      await user.save();
      
      // Redirect based on user role
      if (user.role === 'admin') {
        req.flash('success', 'Welcome to Admin Dashboard');
        return res.redirect('/admin/dashboard');
      } else {
        req.flash('success', 'Login successful! Welcome back.');
        return res.redirect(redirectTo || '/dashboard');
      }
    } else if (purpose === 'item-report') {
      // For item reporting, redirect back to the item form
      req.flash('success', 'Email verified successfully! You can now submit your item report.');
      return res.redirect('/items/new');
    } else {
      // Default redirect
      req.flash('success', 'Email verified successfully!');
      return res.redirect('/');
    }
  } catch (err) {
    console.error('OTP verification error:', err);
    res.status(500).render('error', {
      message: 'Server error',
      error: err
    });
  }
});

// Resend OTP route
router.post('/resend-otp', async (req, res) => {
  try {
    const { email, purpose } = req.body;
    
    console.log('Resend OTP request for:', email, 'Purpose:', purpose);
    
    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    // Generate new OTP
    const otp = generateOTP();
    const otpExpiry = new Date();
    otpExpiry.setMinutes(otpExpiry.getMinutes() + parseInt(process.env.OTP_EXPIRY_MINUTES || 10));
    
    // Update user with new OTP
    user.otp = otp;
    user.otpExpiry = otpExpiry;
    await user.save();
    
    // Send OTP email
    const emailSent = await sendOTPEmail(email, otp, user.name, purpose);
    
    if (!emailSent) {
      return res.status(500).json({ success: false, message: 'Failed to send verification code' });
    }
    
    return res.status(200).json({ success: true, message: 'Verification code sent successfully' });
  } catch (err) {
    console.error('Resend OTP error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// OTP Verification page
router.get('/verify-otp', (req, res) => {
  const { email, purpose, redirectTo } = req.query;
  
  if (!email) {
    return res.redirect('/auth/login');
  }
  
  res.render('auth/verify-otp', {
    email,
    purpose: purpose || 'registration',
    redirectTo
  });
});

module.exports = router;