const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const { syncUser, getMe, verifyOtp } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

// Strict rate limit for Admin OTP verification to prevent brute-force guessing
const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { message: 'Too many OTP verification attempts. Please try again in 15 minutes.' }
});

// Endpoint to sync user data after Firebase login/registration
router.post('/sync', protect, syncUser);

// Verify Admin OTP
router.post('/verify-otp', otpLimiter, protect, verifyOtp);

// Get current user data
router.get('/me', protect, getMe);

module.exports = router;
