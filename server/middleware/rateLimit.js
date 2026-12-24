const rateLimit = require('express-rate-limit');

const isProd = process.env.NODE_ENV === 'production';
const build = (windowMs, prod, dev, message, extra = {}) =>
  rateLimit({ windowMs, limit: isProd ? prod : dev, standardHeaders: true, legacyHeaders: false, message: { message }, ...extra });


exports.loginLimiter = build(15 * 60 * 1000, 10, 200, 'Too many login attempts. Try again in 15 minutes.', { skipSuccessfulRequests: true });
exports.signupLimiter = build(60 * 60 * 1000, 10, 200, 'Too many sign-ups from this network. Try again later.');
exports.apiLimiter = build(15 * 60 * 1000, 600, 5000, 'Too many requests. Please slow down and try again shortly.');