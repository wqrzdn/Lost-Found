const nodemailer = require('nodemailer');

/**
 * Utility functions for sending emails
 */

// Create a transporter object using SMTP
const createTransporter = () => {
  // Check if all required SMTP settings are present
  if (!process.env.SMTP_HOST || !process.env.SMTP_PORT || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.error('Missing SMTP configuration settings');
    throw new Error('Email service is not properly configured');
  }

  const transporterConfig = {
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  };
  
  console.log('Creating email transporter with config:', {
    host: transporterConfig.host,
    port: transporterConfig.port,
    secure: transporterConfig.secure,
    auth: { user: transporterConfig.auth.user }
  });
  
  return nodemailer.createTransport(transporterConfig);
};

/**
 * Generate a random 6-digit OTP
 * @returns {string} 6-digit OTP
 */
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

/**
 * Send OTP email for verification
 * @param {string} email - Recipient email
 * @param {string} otp - One-time password
 * @param {string} name - Recipient name
 * @param {string} type - Type of OTP (registration, login, item-report)
 * @returns {Promise<boolean>} Success status
 */
const sendOTPEmail = async (email, otp, name, type = 'registration') => {
  try {
    if (!email || !otp) {
      console.error('Missing required parameters for sending OTP email', { email, otp: otp ? 'provided' : 'missing' });
      return false;
    }

    const transporter = createTransporter();
    
    // Verify transporter is working
    try {
      await transporter.verify();
      console.log('SMTP connection verified successfully');
    } catch (verifyError) {
      console.error('SMTP verification failed:', verifyError);
      return false;
    }
    
    let subject, intro;
    
    switch (type) {
      case 'registration':
        subject = 'Verify Your Email - Lost & Found';
        intro = 'Thank you for registering with Lost & Found. Please verify your email address to complete your registration.';
        break;
      case 'login':
        subject = 'Login Verification - Lost & Found';
        intro = 'Please verify your email address to complete the login process.';
        break;
      case 'item-report':
        subject = 'Verify Your Email to Submit Report - Lost & Found';
        intro = 'Please verify your email address to submit your lost/found item report.';
        break;
      default:
        subject = 'Email Verification - Lost & Found';
        intro = 'Please verify your email address.';
    }
    
    const mailOptions = {
      from: `"Lost & Found" <${process.env.SMTP_USER}>`,
      to: email,
      subject: subject,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
          <div style="text-align: center; margin-bottom: 20px;">
            <h2 style="color: #3b82f6;">Lost & Found</h2>
          </div>
          <div style="background-color: #f9fafb; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <p style="margin-bottom: 15px;">Hello ${name || 'there'},</p>
            <p style="margin-bottom: 20px;">${intro}</p>
            <p style="margin-bottom: 10px;"><strong>Your verification code:</strong></p>
            <div style="background-color: #e0f2fe; padding: 15px; border-radius: 6px; text-align: center; font-size: 24px; letter-spacing: 5px; font-weight: bold; color: #0369a1; margin-bottom: 20px;">
              ${otp}
            </div>
            <p style="margin-bottom: 20px; font-size: 14px; color: #64748b;">This code will expire in 10 minutes.</p>
          </div>
          <div style="font-size: 13px; color: #64748b; text-align: center;">
            <p>If you didn't request this code, please ignore this email.</p>
            <p>&copy; ${new Date().getFullYear()} Lost & Found. All rights reserved.</p>
          </div>
        </div>
      `
    };
    
    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent:', info.messageId);
    return true;
  } catch (error) {
    console.error('Error sending email:', error);
    return false;
  }
};

module.exports = {
  generateOTP,
  sendOTPEmail
};
