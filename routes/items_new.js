const express = require('express');
const router = express.Router();
const Item = require('../models/Item');
const User = require('../models/User'); // Added User model import
const moment = require('moment');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { requireAuth, checkRole } = require('../middleware/authMiddleware');
const { getGravatarUrl, addGravatarUrls } = require('../utils/gravatarHelper');
const checkPermission = require('../middleware/checkPermission');

/**
 * Item routes for Lost and Found application
 * All routes use MongoDB with Mongoose
 */
module.exports = function(upload) {
  // Update multer to accept up to 5 images with 2MB size limit
  const imageUpload = upload.array('images', 5);
  // Main browse route does NOT require authentication
  // Get all items (feed) - Public access
  router.get('/', async (req, res) => {
    try {
      // Get filter parameters from query string
      const { type, category, date, keyword, country, state, city, isSchoolArea } = req.query;
      
      // Build filter object
      const filter = {};
      if (type) filter.type = type;
      if (category) filter.category = category;
      if (date) filter.date = { $gte: new Date(date), $lte: new Date(date + 'T23:59:59') };
      if (country) filter.country = country;
      if (state) filter.state = state;
      if (city) filter.city = city;
      if (isSchoolArea === 'true') filter.isSchoolArea = true;
      
      // Text search if keyword provided
      if (keyword) {
        filter.$or = [
          { title: { $regex: keyword, $options: 'i' } },
          { description: { $regex: keyword, $options: 'i' } },
          { location: { $regex: keyword, $options: 'i' } }
        ];
      }
      
      console.log('Applying filters:', filter);
      
      // Get items with filters
      const items = await Item.find(filter)
        .sort({ createdAt: 'desc' })
        .limit(50)  // Limit to most recent 50 items
        .populate('user', 'name email')
        .exec();
      
      console.log(`Found ${items.length} items matching the filters`);
      
      // Render the items index page
      res.render('items/index', {
        items,
        type,
        category,
        date,
        keyword,
        country,
        state,
        city,
        isSchoolArea: isSchoolArea || 'false',
        user: req.user,  // Pass user if logged in
        moment
      });
    } catch (error) {
      console.error('Error getting items:', error);
      res.status(500).render('error', {
        message: 'Failed to retrieve items',
        error
      });
    }
  });
  
  // ALL OTHER ROUTES REQUIRE AUTHENTICATION
  // Apply authentication middleware to remaining routes
  router.use(checkAuthenticated);
  
  // Create a middleware to check if user is verified
  function requireVerified(req, res, next) {
    if (!req.user.isVerified) {
      console.log('User not verified:', req.user.email);
      req.flash('error', 'You need to verify your email before posting items');
      return res.redirect('/auth/verify-otp?email=' + req.user.email + '&purpose=item-report');
    }
    next();
  }
  
  // ---------- ENSURE SPECIFIC ROUTES COME BEFORE PATTERN ROUTES ----------
  
  // Display form to create a new item - Requires login
  router.get('/new', (req, res) => {
    res.render('items/new', { 
      req,
      layout: 'layout_new' // Explicitly set layout to match profile page
    });
  });
  
  // Get user's own items - Requires login
  router.get('/my-items', async (req, res) => {
    try {
      const userItems = await Item.find({ user: req.user._id })
        .sort({ createdAt: 'desc' })
        .exec();
        
      res.render('items/my-items', {
        items: userItems,
        moment,
        layout: 'layout_new'
      });
    } catch (error) {
      console.error('Error getting user items:', error);
      req.flash('error', 'Failed to retrieve your items');
      res.redirect('/items');
    }
  });
  
  // ---------- GENERAL ROUTES BELOW ----------
  
  // Show single item
  router.get('/:id', async (req, res) => {
    try {
      // Populate the user field to get user details
      const item = await Item.findById(req.params.id).populate('user', 'name email').exec();
      
      if (!item) {
        return res.status(404).render('error', {
          message: 'Item not found',
          error: { status: 404 }
        });
      }
      
      // Find potential matches
      const matchType = item.type === 'Lost' ? 'Found' : 'Lost';
      const matchCategory = item.category;
      
      // Build match query
      const matchQuery = {
        type: matchType,
        category: matchCategory,
        _id: { $ne: item._id } // Exclude current item
      };
      
      // Add location filters if available
      if (item.country) matchQuery.country = item.country;
      if (item.state) matchQuery.state = item.state;
      if (item.city) matchQuery.city = item.city;
      
      // Find potential matches
      const potentialMatches = await Item.find(matchQuery)
        .sort({ createdAt: 'desc' })
        .limit(3)
        .exec();
      
      // Generate Gravatar URL if user exists
      const gravatarUrl = item.user && item.user.email ? getGravatarUrl(item.user.email, 32) : null;
      
      res.render('items/show', {
        item,
        potentialMatches,
        moment,
        req,
        gravatarUrl
      });
    } catch (error) {
      console.error('Error showing item:', error);
      res.status(500).render('error', {
        message: 'Server error',
        error: error
      });
    }
  });
  
  // PROTECTED ROUTES - Authentication required
  
  // Edit item form - Requires login and ownership OR admin role
  router.get('/:id/edit', checkAuthenticated, async (req, res) => {
    try {
      const item = await Item.findById(req.params.id).exec();
      
      if (!item) {
        return res.status(404).render('error', {
          message: 'Item not found',
          error: { status: 404 }
        });
      }
      
      // Check permissions - ADMIN CHECK ADDED
      // Admins can edit any item, regular users can only edit their own
      if (req.user && item.user && 
          req.user.role !== 'admin' && // Add admin bypass check
          item.user.toString() !== req.user._id.toString()) {
        console.log('Edit permission denied. User role:', req.user.role, 'User ID:', req.user._id, 'Item owner ID:', item.user);
        req.flash('error', 'You do not have permission to edit this item');
        return res.redirect(`/items/${item._id}`);
      }
      console.log('Edit permission granted to user:', req.user.email, 'Role:', req.user.role);
      
      res.render('items/edit', {
        item,
        req,
        layout: 'layout_new' // Explicitly set layout to match profile page
      });
    } catch (error) {
      console.error('Error showing edit form:', error);
      res.status(500).render('error', {
        message: 'Server error',
        error: error
      });
    }
  });
  
  // Update item - Requires login and ownership OR admin role
  router.put('/:id', checkAuthenticated, imageUpload, async (req, res) => {
    try {
      const item = await Item.findById(req.params.id).exec();
      
      if (!item) {
        return res.status(404).render('error', {
          message: 'Item not found',
          error: { status: 404 }
        });
      }
      
      // Check permissions - ADMIN CHECK ADDED
      // Admins can update any item, regular users can only update their own
      if (req.user && item.user && 
          req.user.role !== 'admin' && // Add admin bypass check
          item.user.toString() !== req.user._id.toString()) {
        console.log('Update permission denied. User role:', req.user.role);
        req.flash('error', 'You do not have permission to edit this item');
        return res.redirect(`/items/${item._id}`);
      }
      console.log('Update permission granted to user:', req.user.email, 'Role:', req.user.role);
      
      // Update item fields
      const { 
        title, description, category, location, 
        countryName, stateName, cityName, locality,
        date, contact, type, latitude, longitude
      } = req.body;
      
      // Use the name values instead of codes
      const country = countryName || req.body.country;
      const state = stateName || req.body.state;
      const city = cityName || req.body.city;
      
      // Update basic fields
      item.title = title;
      item.description = description;
      item.category = category;
      item.type = type.toLowerCase();
      item.location = location || city || country || 'Unknown location';
      item.country = country;
      item.state = state;
      item.city = city;
      item.locality = locality;
      item.date = date;
      item.contact = contact;
      item.coordinates.latitude = latitude || null;
      item.coordinates.longitude = longitude || null;
      
      // Process uploaded images if any (up to 5)
      if (req.files && req.files.length > 0) {
        // Helper function to delete old image
        const deleteOldImage = (imagePath) => {
          if (imagePath) {
            const oldImagePath = path.join(__dirname, '..', 'public', imagePath.replace(/^\//, ''));
            if (fs.existsSync(oldImagePath)) {
              try {
                fs.unlinkSync(oldImagePath);
                console.log('Deleted old image:', oldImagePath);
              } catch (unlinkError) {
                console.error('Error deleting old image:', unlinkError);
                // Continue with the update even if delete fails
              }
            }
          }
        };

        // Process each uploaded image
        req.files.forEach((file, index) => {
          const imagePath = '/uploads/' + path.basename(file.path);
          switch(index) {
            case 0:
              deleteOldImage(item.image1);
              item.image1 = imagePath;
              break;
            case 1:
              deleteOldImage(item.image2);
              item.image2 = imagePath;
              break;
            case 2:
              deleteOldImage(item.image3);
              item.image3 = imagePath;
              break;
            case 3:
              deleteOldImage(item.image4);
              item.image4 = imagePath;
              break;
            case 4:
              deleteOldImage(item.image5);
              item.image5 = imagePath;
              break;
          }
        });
      }
      
      // Save updated item
      await item.save();
      
      req.flash('success', 'Item updated successfully');
      res.redirect(`/items/${item._id}`);
    } catch (error) {
      console.error('Error updating item:', error);
      res.status(500).render('error', {
        message: 'Failed to update item',
        error: error
      });
    }
  });
  
  // Delete item - Requires login and ownership OR admin role
  router.delete('/:id', checkAuthenticated, async (req, res) => {
    try {
      const item = await Item.findById(req.params.id).exec();
      
      if (!item) {
        return res.status(404).render('error', {
          message: 'Item not found',
          error: { status: 404 }
        });
      }
      
      // Check permissions - ADMIN CHECK ADDED
      // Admins can delete any item, regular users can only delete their own
      if (req.user && item.user && 
          req.user.role !== 'admin' && // Add admin bypass check
          item.user.toString() !== req.user._id.toString()) {
        console.log('Delete permission denied. User role:', req.user.role);
        req.flash('error', 'You do not have permission to delete this item');
        return res.redirect(`/items/${item._id}`);
      }
      console.log('Delete permission granted to user:', req.user.email, 'Role:', req.user.role);
      
      // Delete images if they exist
      if (item.image1) {
        const imagePath1 = path.join(__dirname, '..', 'public', item.image1);
        if (fs.existsSync(imagePath1)) {
          fs.unlinkSync(imagePath1);
        }
      }
      
      if (item.image2) {
        const imagePath2 = path.join(__dirname, '..', 'public', item.image2);
        if (fs.existsSync(imagePath2)) {
          fs.unlinkSync(imagePath2);
        }
      }
      
      // Remove item from user's items array
      if (item.user) {
        await User.findByIdAndUpdate(item.user, {
          $pull: { items: item._id }
        });
      }
      
      // Delete the item
      await Item.findByIdAndDelete(req.params.id);
      
      req.flash('success', 'Item deleted successfully');
      res.redirect('/items');
    } catch (error) {
      console.error('Error deleting item:', error);
      res.status(500).render('error', {
        message: 'Failed to delete item',
        error: error
      });
    }
  });
  
  // Create a new item - Requires login and verified email
  router.post('/', checkAuthenticated, requireVerified, imageUpload, async (req, res) => {
    try {
      console.log('POST /items - Form submission received');
      console.log('Request body:', req.body);
      console.log('Files:', req.files ? req.files.length : 0);
      
      // DEBUG: Log detailed file information to help diagnose issues
      if (req.files && req.files.length > 0) {
        console.log('File details:');
        req.files.forEach((file, index) => {
          console.log(`File ${index + 1}:`, {
            originalname: file.originalname,
            mimetype: file.mimetype,
            size: file.size,
            path: file.path,
            destination: file.destination
          });
        });
      } else {
        console.log('No files were uploaded with the request');
        console.log('Request headers:', req.headers);
        console.log('Form enctype:', req.headers['content-type']);
      }
      
      // Check if this is a school/college area submission
      const isSchoolArea = req.body.isSchoolArea === 'true';
      
      if (isSchoolArea) {
        console.log('Processing school/college area submission');
        const { 
          schoolName, schoolLocation, schoolItemDescription, 
          schoolContact, schoolDate, type 
        } = req.body;
        
        // Validate required fields for school submission
        if (!schoolName || !schoolLocation || !schoolItemDescription || !schoolContact || !schoolDate || !type) {
          console.error('School form validation failed - missing required fields');
          return res.status(400).send('All required fields must be filled');
        }
        
        try {
          // Create new item document with school-specific data
          const newItem = new Item({
            title: `Item in ${schoolName}`,
            description: schoolItemDescription,
            category: 'School/College',
            type: type.toLowerCase(),
            location: schoolLocation,
            country: 'School/College Area',
            state: 'N/A',
            city: schoolName,
            date: schoolDate,
            contact: schoolContact,
            isSchoolArea: true,
            schoolName,
            schoolLocation,
            user: req.user && req.user._id ? req.user._id : null
          });
          
          console.log('School item document created, saving to database...');
          
          // Save item to database
          const savedItem = await newItem.save();
          console.log('School item saved successfully with ID:', savedItem._id);
          
          // If user is logged in, associate item with user
          if (req.user && req.user._id) {
            console.log('Associating item with user:', req.user.email);
            await User.findByIdAndUpdate(req.user._id, {
              $push: { items: savedItem._id }
            });
          }
          
          // Flash success message and redirect
          req.flash('success', 'School/College item posted successfully');
          return res.redirect('/items/' + savedItem._id);
        } catch (innerError) {
          console.error('Error saving school item:', innerError);
          req.flash('error', 'Failed to create school item. Please try again.');
          return res.status(500).render('error', {
            message: 'Error saving school item',
            error: innerError
          });
        }
      }
      
      // Standard form processing for non-school items
      const { 
        title, description, category, location, 
        countryName, stateName, cityName, locality,
        date, contact, type, latitude, longitude
      } = req.body;
      
      // Use the name values instead of codes
      const country = countryName || req.body.country;
      const state = stateName || req.body.state;
      const city = cityName || req.body.city;
      
      console.log('Extracted data:', { title, category, country, state, city, date, contact, type });
      
      // Validate required fields
      if (!title || !category || !country || !state || !city || !date || !contact || !type) {
        console.error('Validation failed - missing required fields');
        return res.status(400).send('All required fields must be filled');
      }
      
      // Process uploaded images (up to 5)
      let image1 = null;
      let image2 = null;
      let image3 = null;
      let image4 = null;
      let image5 = null;
      let previewImage = null;
      
      console.log('Processing uploaded files:', req.files ? req.files.length : 0);
      
      if (req.files && req.files.length > 0) {
        // Process each uploaded image
        req.files.forEach((file, index) => {
          console.log(`Processing file ${index}:`, file.originalname);
          const imagePath = '/uploads/' + path.basename(file.path);
          
          // Assign each image to its respective field
          switch(index) {
            case 0: image1 = imagePath; break;
            case 1: image2 = imagePath; break;
            case 2: image3 = imagePath; break;
            case 3: image4 = imagePath; break;
            case 4: image5 = imagePath; break;
          }
        });
        
        // Get the preview image index from the form
        const previewImageIndex = parseInt(req.body.previewImageIndex || 0);
        console.log('Preview image index:', previewImageIndex);
        
        // Make sure the preview index is valid
        const validIndex = Math.min(previewImageIndex, req.files.length - 1);
        
        // Get the image path based on the index
        const imagePaths = [image1, image2, image3, image4, image5].filter(Boolean);
        previewImage = imagePaths[validIndex] || image1;
        
        console.log('Image paths:', { image1, image2, image3, image4, image5, previewImage });
      }
      
      // Create new item with better error handling
      try {
        console.log('Creating new item with user:', req.user ? req.user.email : 'No user');
        
        // Create new item document
        const newItem = new Item({
          title,
          description,
          category,
          type: type.toLowerCase(),
          // Set default location if empty - using city or country name as fallback
          location: location || city || country || 'Unknown location',
          country,
          state,
          city,
          locality,
          date,
          contact,
          image1,
          image2,
          image3,
          image4,
          image5,
          previewImage,
          coordinates: {
            type: 'Point',
            coordinates: [parseFloat(longitude) || 0, parseFloat(latitude) || 0]
          },
          // Make sure user ID is handled properly
          user: req.user._id
        });
        
        console.log('Item document created, saving to database...');
        
        // Save item to database
        const savedItem = await newItem.save();
        console.log('Item saved successfully with ID:', savedItem._id);
        
        // If user is logged in, associate item with user
        if (req.user && req.user._id) {
          console.log('Associating item with user:', req.user.email);
          await User.findByIdAndUpdate(req.user._id, {
            $push: { items: savedItem._id }
          });
        }
        
        // Flash success message and redirect
        req.flash('success', 'Item posted successfully');
        return res.redirect('/items/' + savedItem._id);
      } catch (innerError) {
        console.error('Error saving item:', innerError);
        req.flash('error', 'Failed to create item. Please try again.');
        return res.status(500).render('error', {
          message: 'Error saving item',
          error: innerError
        });
      }
    } catch (error) {
      console.error('Error creating item:', error);
      res.status(500).render('error', {
        message: 'Failed to create item',
        error: error
      });
    }
  });
  
  // Search route
  router.get('/search/:keyword', checkAuthenticated, async (req, res) => {
    try {
      const { keyword } = req.params;
      
      // Build search query
      const searchQuery = {
        $or: [
          { title: new RegExp(keyword, 'i') },
          { description: new RegExp(keyword, 'i') },
          { category: new RegExp(keyword, 'i') },
          { location: new RegExp(keyword, 'i') },
          { country: new RegExp(keyword, 'i') },
          { state: new RegExp(keyword, 'i') },
          { city: new RegExp(keyword, 'i') }
        ]
      };
      
      // Get matching items
      const items = await Item.find(searchQuery)
        .sort({ createdAt: 'desc' })
        .limit(50)
        .exec();
      
      res.render('items/search-results', {
        items,
        keyword,
        moment,
        req
      });
    } catch (error) {
      console.error('Error searching items:', error);
      res.status(500).render('error', {
        message: 'Error searching items',
        error: error
      });
    }
  });
  
  // Authentication middleware
  function checkAuthenticated(req, res, next) {
    if (!req.user) {
      // Store the URL the user was trying to access
      req.session.returnTo = req.originalUrl;
      
      // Flash a message
      req.flash('error', 'Please log in to access this feature');
      
      return res.redirect('/auth/login');
    }
    next();
  }
  
  return router;
};
