/**
 * Public routes for browsing lost and found items without authentication
 */

const express = require('express');
const router = express.Router();
const Item = require('../models/Item');

// Public browse page - accessible without login
router.get('/browse', async (req, res) => {
  try {
    console.log('Public browsing of items accessed');
    
    // Extract query parameters for filtering
    const { type, category, location, page = 1 } = req.query;
    const query = {};
    
    // Build query based on filters
    if (type && ['lost', 'found'].includes(type)) {
      query.type = type;
    }
    
    if (category) {
      query.category = category;
    }
    
    if (location) {
      // Use regex for partial location matching
      query.location = { $regex: location, $options: 'i' };
    }
    
    // Only show active items to the public
    query.status = 'active';
    
    // Set up pagination
    const limit = 9; // Items per page
    const skip = (page - 1) * limit;
    
    // Get total count for pagination
    const totalItems = await Item.countDocuments(query);
    const totalPages = Math.ceil(totalItems / limit);
    
    // Get items with pagination and sorting
    const items = await Item.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(); // Use lean for better performance
    
    // Log for monitoring
    console.log(`Found ${items.length} public items matching query:`, query);
    
    // Render the public browse page
    res.render('public/browse', {
      items,
      query: req.query,
      currentPage: parseInt(page),
      totalPages,
      totalItems
    });
  } catch (error) {
    console.error('Error in public browse route:', error);
    res.status(500).render('error', {
      message: 'Error loading items',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
});

// Public item details page - accessible without login
router.get('/item/:id', async (req, res) => {
  try {
    // Populate the user field to get user details
    const item = await Item.findById(req.params.id).populate('user', 'name email');
    
    if (!item || item.status !== 'active') {
      return res.status(404).render('error', {
        message: 'Item not found',
        error: { status: 404 }
      });
    }
    
    // Render item details without contact information
    // Contact info is only available after login
    // Pass moment for date formatting
    res.render('public/item', { 
      item,
      moment: require('moment')
    });
  } catch (error) {
    console.error('Error loading public item details:', error);
    res.status(500).render('error', {
      message: 'Error loading item details',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
});

// Terms of Service route - accessible without login
router.get('/terms', (req, res) => {
  try {
    console.log('Terms of Service page accessed');
    
    res.render('terms', {
      title: 'Terms and Conditions - Lost & Found',
      description: 'Terms and Conditions for using the Lost & Found platform.',
      keywords: 'terms, conditions, legal, rules, lost and found',
      user: req.user,
      layout: false // Disable layouts completely
    });
  } catch (error) {
    console.error('Error loading Terms of Service page:', error);
    res.status(500).render('error', {
      message: 'Error loading Terms of Service',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
});

// Privacy Policy route - accessible without login
router.get('/privacy', (req, res) => {
  try {
    console.log('Privacy Policy page accessed');
    
    res.render('privacy', {
      title: 'Privacy Policy - Lost & Found',
      description: 'Privacy Policy for using the Lost & Found platform.',
      keywords: 'privacy, policy, data protection, personal information, lost and found',
      user: req.user,
      layout: false // Disable layouts completely
    });
  } catch (error) {
    console.error('Error loading Privacy Policy page:', error);
    res.status(500).render('error', {
      message: 'Error loading Privacy Policy',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
});

// Cookie Policy route - accessible without login
router.get('/cookies', (req, res) => {
  try {
    console.log('Cookie Policy page accessed');
    
    res.render('cookies', {
      title: 'Cookie Policy - Lost & Found',
      description: 'Cookie Policy for using the Lost & Found platform.',
      keywords: 'cookies, policy, tracking, browser, lost and found',
      user: req.user,
      layout: false // Disable layouts completely
    });
  } catch (error) {
    console.error('Error loading Cookie Policy page:', error);
    res.status(500).render('error', {
      message: 'Error loading Cookie Policy',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
});

module.exports = router;
