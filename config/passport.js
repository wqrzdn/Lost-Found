const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

// Serialize user for the session
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// Deserialize user from the session
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

// Configure Google OAuth Strategy
passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.NODE_ENV === 'production' 
      ? process.env.BASE_URL + '/auth/google/callback' 
      : '/auth/google/callback',
    proxy: true
  },
  async (accessToken, refreshToken, profile, done) => {
    try {
      console.log('Google profile received:', { 
        id: profile.id,
        displayName: profile.displayName,
        email: profile.emails && profile.emails[0] ? profile.emails[0].value : 'No email provided'
      });
      
      // Validate required profile data
      if (!profile.id) {
        return done(new Error('No Google ID provided in profile'), null);
      }
      
      if (!profile.emails || !profile.emails[0] || !profile.emails[0].value) {
        return done(new Error('No email provided in Google profile'), null);
      }
      
      // Check if user already exists with Google ID
      let user = await User.findOne({ googleId: profile.id });
      
      if (user) {
        console.log('User found with Google ID:', user.email);
        // Update profile image if it has changed
        if (profile.photos && profile.photos[0] && profile.photos[0].value && 
            user.profileImage !== profile.photos[0].value) {
          user.profileImage = profile.photos[0].value;
          await user.save();
          console.log('Updated profile image for user:', user.email);
        }
        return done(null, user);
      }
      
      // Check if user exists with same email
      user = await User.findOne({ email: profile.emails[0].value });
      
      if (user) {
        console.log('User found with matching email, updating with Google ID:', user.email);
        // User exists with email, update with Google ID
        user.googleId = profile.id;
        if (profile.photos && profile.photos[0] && profile.photos[0].value) {
          user.profileImage = profile.photos[0].value;
        }
        await user.save();
        return done(null, user);
      }
      
      // Create new user
      console.log('Creating new user from Google profile:', profile.emails[0].value);
      const newUser = new User({
        name: profile.displayName,
        email: profile.emails[0].value,
        googleId: profile.id,
        profileImage: profile.photos && profile.photos[0] ? profile.photos[0].value : null,
        isVerified: true, // Google-authenticated users are automatically verified
        lastLogin: new Date()
      });
      
      await newUser.save();
      console.log('New user created successfully:', newUser.email);
      return done(null, newUser);
    } catch (err) {
      console.error('Google authentication error:', err);
      return done(err, null);
    }
  }
));

module.exports = passport;
