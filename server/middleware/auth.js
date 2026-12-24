
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');


exports.protect = (...roles) => async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError(401, 'Please log in to continue.');

 
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new AppError(401, 'Your session has expired. Please log in again.');
  }

  
  const user = await User.findById(payload.id);
  if (!user) throw new AppError(401, 'This account no longer exists.');
  if (user.passwordChangedAt && payload.iat < Math.floor(user.passwordChangedAt.getTime() / 1000))
    throw new AppError(401, 'Your password was changed. Please log in again.');

  
  if (roles.length && !roles.includes(user.role)) throw new AppError(403, 'You do not have permission to do this.');

  req.user = user; 
  next();
};
