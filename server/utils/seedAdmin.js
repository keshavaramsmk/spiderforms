const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { ROLES } = require('../config/constants');

module.exports = async function seedAdmin() {
  if (await User.exists({ role: ROLES.ADMIN })) return;
  await User.create({
    role: ROLES.ADMIN,
    name: 'Administrator',
    loginId: process.env.ADMIN_ID || 'admin',
    password: await bcrypt.hash(process.env.ADMIN_PASSWORD || 'admin123', 10),
  });
  console.log('Created first admin account. Change its password after logging in.');
};