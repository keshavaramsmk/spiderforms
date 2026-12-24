const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const escapeRegex = require('../utils/escapeRegex');
const { protect } = require('../middleware/auth');
const { ROLES } = require('../config/constants');
const Form = require('../models/Form');
const Application = require('../models/Application');

router.use(protect(ROLES.ADMIN)); 

const officeView = (u) => ({ _id: u._id, name: u.name, loginId: u.loginId, createdAt: u.createdAt });
const checkPassword = (p) => {
  if (p.length < 6 || p.length > 72) throw new AppError(400, 'Password must be 6 to 72 characters.');
};

router.get('/offices', async (req, res) => {
  const offices = await User.find({ role: ROLES.OFFICE }).sort('name');
  res.json(offices.map(officeView));
});

router.post('/offices', async (req, res) => {
  const name = String(req.body?.name || '').trim().replace(/\s+/g, ' '); 
  const loginId = String(req.body?.loginId || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!name || name.length > 80) throw new AppError(400, 'Enter the office name (up to 80 characters).');
  if (!/^[a-z0-9._-]{3,30}$/.test(loginId)) throw new AppError(400, 'Login ID: 3 to 30 letters, digits, dots, dashes or underscores.');
  checkPassword(password);

 
  if (await User.exists({ role: ROLES.OFFICE, name: new RegExp(`^${escapeRegex(name)}$`, 'i') }))
    throw new AppError(409, 'An account for this office already exists.');
  if (await User.exists({ loginId })) throw new AppError(409, 'This login ID is already taken.');

  const office = await User.create({
    role: ROLES.OFFICE, 
    name,
    loginId,
    password: await bcrypt.hash(password, 10),
  });
  res.status(201).json(officeView(office));
});

router.patch('/offices/:id/password', async (req, res) => {
  const password = String(req.body?.password || '');
  checkPassword(password);
  const office = await User.findOne({ _id: req.params.id, role: ROLES.OFFICE }); 
  if (!office) throw new AppError(404, 'Account not found.');

  office.password = await bcrypt.hash(password, 10);
  office.passwordChangedAt = new Date(); 
  await office.save();
  res.json({ ok: true });
});

router.delete('/offices/:id', async (req, res) => {
  const office = await User.findOne({ _id: req.params.id, role: ROLES.OFFICE });
  if (!office) throw new AppError(404, 'Account not found.');

  
  const needed = await Application.countDocuments({
    isActive: true,
    stages: office._id,
    $expr: { $gte: [{ $indexOfArray: ['$stages', office._id] }, '$stageIndex'] },
  });
  if (needed)
    throw new AppError(409, `${needed} open application(s) still need this office. Let them finish before removing it.`);
  
  await Form.updateMany({ $or: [{ issuedBy: office._id }, { workflow: office._id }] }, { isOpen: false });
  await office.deleteOne();
  res.json({ ok: true });
});

module.exports = router;