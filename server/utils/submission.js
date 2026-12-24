const path = require('path');
const AppError = require('./AppError');

const LIMIT = { text: 500, textarea: 5000 };


module.exports = function buildSubmission(form, rawAnswers, uploads, previous = []) {
  let raw = {};
  if (rawAnswers) {
    try { raw = JSON.parse(rawAnswers); } catch { throw new AppError(400, 'Your answers could not be read.'); }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new AppError(400, 'Your answers could not be read.');
  }

  const fileKeys = new Set(form.fields.filter((f) => f.type === 'file').map((f) => f.key));
  if (uploads.some((u) => !fileKeys.has(u.fieldname))) throw new AppError(400, 'An unexpected file was sent.');

  const answers = {};
  const files = [...previous];

  for (const f of form.fields) {
    if (f.type === 'file') {
      const sent = uploads.filter((u) => u.fieldname === f.key);
      if (sent.length > 1) throw new AppError(400, `Upload only one file for “${f.label}”.`);
      if (sent[0]) {
        const i = files.findIndex((x) => x.key === f.key);
        if (i >= 0) files.splice(i, 1); 
        files.push({ key: f.key, name: path.basename(sent[0].originalname).slice(0, 100), upload: sent[0] });
      } else if (f.required && !files.some((x) => x.key === f.key)) {
        throw new AppError(400, `Upload a file for “${f.label}”.`);
      }
      continue;
    }

    
    const value = ['string', 'number'].includes(typeof raw[f.key]) ? String(raw[f.key]).trim() : '';
    if (!value) {
      if (f.required) throw new AppError(400, `“${f.label}” is required.`);
      continue;
    }
    if (f.type === 'text' && value.length > LIMIT.text) throw new AppError(400, `“${f.label}” is too long.`);
    if (f.type === 'textarea' && value.length > LIMIT.textarea) throw new AppError(400, `“${f.label}” is too long.`);
    if (f.type === 'number' && (!Number.isFinite(Number(value)) || Math.abs(Number(value)) > 1e12))
      throw new AppError(400, `“${f.label}” must be a number.`);
    if (f.type === 'date' && !(/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))))
      throw new AppError(400, `“${f.label}” must be a valid date.`);
    if (f.type === 'select' && !f.options.includes(value)) throw new AppError(400, `“${f.label}” has an invalid choice.`);
    answers[f.key] = value;
  }
  return { answers, files };
};