

const { Schema, model } = require('mongoose');
const { FIELD_TYPES } = require('../config/constants');


const fieldSchema = new Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true, trim: true, maxlength: 200 },
    type: { type: String, enum: FIELD_TYPES, required: true },
    required: { type: Boolean, default: false },
    options: [String], 
  },
  { _id: false }
);

const formSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 1000 },
    issuedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    fields: { type: [fieldSchema], validate: (v) => v.length > 0 },
    audience: { departments: [String], years: [Number] }, 
    workflow: [{ type: Schema.Types.ObjectId, ref: 'User' }], 
        
    routing: {
      edges: [
        {
          _id: false,
          from: { type: String, default: null }, 
          to: { type: String, required: true },
          when: { field: String, values: [String] }, 
        },
      ],
    },
    isOpen: { type: Boolean, default: true },
  },
  { timestamps: true }
);


formSchema.index({ issuedBy: 1, createdAt: -1 });

module.exports = model('Form', formSchema);