const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const AppError = require('./AppError');
const { encryptBuffer, decryptBuffer } = require('./crypto');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });


const filePath = (stored) => path.join(UPLOAD_DIR, path.basename(stored));

const MAX_MB = 5;

const ALLOWED = {
  '.pdf': ['application/pdf'],
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.doc': ['application/msword'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
};

const SIGNATURES = {
  '.pdf': [Buffer.from('%PDF')],
  '.png': [Buffer.from([0x89, 0x50, 0x4e, 0x47])],
  '.jpg': [Buffer.from([0xff, 0xd8, 0xff])],
  '.jpeg': [Buffer.from([0xff, 0xd8, 0xff])],
  '.docx': [Buffer.from([0x50, 0x4b, 0x03, 0x04])],
  '.doc': [Buffer.from([0xd0, 0xcf, 0x11, 0xe0])],
};
const looksReal = (file) => {
  const ext = path.extname(file.originalname).toLowerCase();
  return (SIGNATURES[ext] || []).some((sig) => file.buffer.subarray(0, sig.length).equals(sig));
};

const upload = multer({
  storage: multer.memoryStorage(), 
  limits: { fileSize: MAX_MB * 1024 * 1024, files: 10, fields: 10, fieldSize: 300 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED[ext]?.includes(file.mimetype)) return cb(new AppError(400, 'Only PDF, PNG, JPG or Word files are allowed.'));
    cb(null, true);
  },
}).any(); 


exports.handleUpload = (req, res, next) =>
  upload(req, res, (err) => {
    if (err instanceof AppError) return next(err);
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return next(new AppError(400, `Each file must be ${MAX_MB} MB or smaller.`));
      if (err.code === 'LIMIT_FILE_COUNT') return next(new AppError(400, 'Too many files.'));
      return next(new AppError(400, 'Upload failed. Check your files and try again.'));
    }
    const bad = (req.files || []).find((f) => !looksReal(f));
    if (bad) return next(new AppError(400, `“${bad.originalname}” is not a valid file of that type.`));
    next();
  });


async function saveEncrypted(file) {
  const { data, meta } = encryptBuffer(file.buffer);
  const stored = crypto.randomBytes(16).toString('hex') + '.enc';
  await fs.promises.writeFile(filePath(stored), data, { flag: 'wx' }); 
  return { stored, ...meta };
}

const removeFiles = (names) =>
  Promise.all(names.filter(Boolean).map((n) => fs.promises.unlink(filePath(n)).catch(() => {})));
exports.removeFiles = removeFiles;


exports.persist = async (files) => {
  const written = [];
  try {
    const result = [];
    for (const f of files) {
      if (!f.upload) { result.push(f); continue; } 
      const saved = await saveEncrypted(f.upload);
      written.push(saved.stored);
      result.push({ key: f.key, name: f.name, ...saved });
    }
    return { files: result, written };
  } catch (err) {
    await removeFiles(written);
    throw err;
  }
};


exports.readDecrypted = async (record) => {
  try {
    const data = await fs.promises.readFile(filePath(record.stored));
    return decryptBuffer(data, record);
  } catch (err) {
    if (err.code === 'ENOENT') throw new AppError(404, 'File not found.');
    console.error('Could not decrypt', record.stored, '-', err.message); 
    throw new AppError(500, 'This file could not be opened.');
  }
};