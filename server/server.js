

require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');
const seedAdmin = require('./utils/seedAdmin');

for (const key of ['MONGO_URI', 'JWT_SECRET']) {
  if (!process.env[key]) {
    console.error(`Missing ${key} in .env`);
    process.exit(1);
  }
}
if (process.env.JWT_SECRET.length < 16) {
  console.error('JWT_SECRET must be at least 16 characters.');
  process.exit(1);
}

try {
  require('./utils/crypto').assertKey();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('Connected to MongoDB');
    await seedAdmin();
    const port = process.env.PORT || 5000;
    app.listen(port, () => console.log('Server running on http://localhost:' + port));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });