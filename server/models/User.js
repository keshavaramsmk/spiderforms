

const { Schema, model } = require('mongoose');
const { ROLES } = require('../config/constants');

const userSchema = new Schema(
  {
    role: { type: String, enum: Object.values(ROLES), required: true },
    
    loginId: { type: String, required: true, unique: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    
    password: { type: String, required: true, select: false },
    department: String, 
    year: Number,
    passwordChangedAt: Date,        
  },
  { timestamps: true }
);

module.exports = model('User', userSchema);
