const crypto = require('crypto');
const fs = require('fs');

let cached;


function masterKey() {
  if (cached) return cached;
  let hex = process.env.FILE_ENCRYPTION_KEY;
  if (!hex && process.env.FILE_ENCRYPTION_KEY_FILE) hex = fs.readFileSync(process.env.FILE_ENCRYPTION_KEY_FILE, 'utf8');
  hex = String(hex || '').trim();
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new Error('FILE_ENCRYPTION_KEY must be 64 hex characters (32 bytes).');
  cached = Buffer.from(hex, 'hex');
  return cached;
}
exports.assertKey = () => { masterKey(); };


exports.encryptBuffer = (plain) => {
  const dataKey = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', dataKey, iv);
  const data = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag(); 

  const wrapIv = crypto.randomBytes(12);
  const wrapper = crypto.createCipheriv('aes-256-gcm', masterKey(), wrapIv);
  const wrapped = Buffer.concat([wrapper.update(dataKey), wrapper.final()]);
  const wrapTag = wrapper.getAuthTag();

  return {
    data,
    meta: {
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      dek: Buffer.concat([wrapIv, wrapTag, wrapped]).toString('base64'), 
    },
  };
};


exports.decryptBuffer = (data, meta) => {
  const blob = Buffer.from(meta.dek, 'base64');
  const unwrapper = crypto.createDecipheriv('aes-256-gcm', masterKey(), blob.subarray(0, 12));
  unwrapper.setAuthTag(blob.subarray(12, 28));
  const dataKey = Buffer.concat([unwrapper.update(blob.subarray(28)), unwrapper.final()]);

  const decipher = crypto.createDecipheriv('aes-256-gcm', dataKey, Buffer.from(meta.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(meta.tag, 'base64'));
  return Buffer.concat([decipher.update(data), decipher.final()]);
};