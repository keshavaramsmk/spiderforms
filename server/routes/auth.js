const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { protect } = require('../middleware/auth');
const { ROLES, DEPARTMENTS, YEARS } = require('../config/constants');
const { loginLimiter, signupLimiter } = require('../middleware/rateLimit');

const signToken = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });


const publicUser = (u) => ({
  _id: u._id, role: u.role, loginId: u.loginId, name: u.name, department: u.department, year: u.year,
});
const sendSession = (res, user, status = 200) =>
  res.status(status).json({ token: signToken(user), user: publicUser(user) });


router.get('/meta', (req, res) => res.json({ departments: DEPARTMENTS, years: YEARS }));

router.post('/signup',signupLimiter, async (req, res) => {
  const { rollNumber, name, department, year, password } = req.body || {};

  
  const loginId = String(rollNumber || '').trim().toLowerCase();
  const cleanName = String(name || '').trim();
  const pass = String(password || '');

  if (!/^[a-z0-9]{4,20}$/.test(loginId)) throw new AppError(400, 'Enter a valid roll number (letters and digits only).');
  if (!cleanName) throw new AppError(400, 'Enter your name.');
  if (!DEPARTMENTS.includes(department)) throw new AppError(400, 'Choose your department.');
  if (!YEARS.includes(Number(year))) throw new AppError(400, 'Choose your academic year.');
  if (pass.length < 6 || pass.length > 72) throw new AppError(400, 'Password must be 6 to 72 characters.');

  if (await User.exists({ loginId })) throw new AppError(409, 'An account with this roll number already exists.');

  const user = await User.create({
    role: ROLES.STUDENT, 
    loginId,
    name: cleanName,
    department,
    year: Number(year),
    password: await bcrypt.hash(pass, 10), 
  });
  sendSession(res, user, 201);
});

router.post('/login',loginLimiter, async (req, res) => {
  const loginId = String(req.body?.loginId || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  const user = await User.findOne({ loginId }).select('+password'); 
  const ok = user && (await bcrypt.compare(password, user.password));

  
  if (!ok) throw new AppError(401, 'Incorrect ID or password.');
  sendSession(res, user);
});


router.get('/me', protect(), (req, res) => res.json(publicUser(req.user)));


router.patch('/password', protect(), async (req, res) => {
  const current = String(req.body?.currentPassword || '');
  const next = String(req.body?.newPassword || '');
  if (next.length < 6 || next.length > 72) throw new AppError(400, 'New password must be 6 to 72 characters.');

  const user = await User.findById(req.user._id).select('+password');
  
  if (!(await bcrypt.compare(current, user.password))) throw new AppError(400, 'Current password is incorrect.');
  if (current === next) throw new AppError(400, 'Choose a password different from the current one.');

  user.password = await bcrypt.hash(next, 10);
  user.passwordChangedAt = new Date();
  await user.save();
  sendSession(res, user); 
});

module.exports = router;