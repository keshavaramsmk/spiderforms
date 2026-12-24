const { Schema, model } = require('mongoose');

const ACTIVE = ['pending', 'correction'];

const applicationSchema = new Schema(
  {
    form: { type: Schema.Types.ObjectId, ref: 'Form', required: true },
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    answers: { type: Schema.Types.Mixed, default: {} }, 
    files: [{ _id: false, key: String, name: String, stored: String, iv: String, tag: String, dek: String }],
    
    stages: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    stageIndex: { type: Number, default: 0 },
    status: { type: String, enum: ['pending', 'correction', 'rejected', 'completed'], default: 'pending' },
    isActive: { type: Boolean, default: true }, 
    completedAt: Date, 
    history: [
      {
        _id: false,
        action: { type: String, enum: ['submitted', 'approved', 'rejected', 'correction_requested', 'resubmitted'] },
        byName: String,
        remark: { type: String, default: '' },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true, minimize: false }
);


applicationSchema.pre('validate', function () {
  this.isActive = ACTIVE.includes(this.status);
});


applicationSchema.index({ form: 1, student: 1 }, { unique: true, partialFilterExpression: { isActive: true } });
applicationSchema.index({ student: 1, updatedAt: -1 });
applicationSchema.index({ stages: 1, updatedAt: -1 });
applicationSchema.index({ form: 1, createdAt: -1 });

module.exports = model('Application', applicationSchema);