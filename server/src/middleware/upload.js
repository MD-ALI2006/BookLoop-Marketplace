import multer from 'multer';
import { UPLOAD_LIMITS } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

// Files are kept in memory (max 4 × 5 MB) and only persisted after the rest of the
// form has been validated – no orphaned files when validation fails.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: UPLOAD_LIMITS.maxFileSizeBytes,
    files: UPLOAD_LIMITS.maxFiles,
    fields: 20,
  },
  fileFilter(_req, file, cb) {
    if (UPLOAD_LIMITS.allowedMimeTypes.includes(file.mimetype)) return cb(null, true);
    cb(ApiError.badRequest('Images must be JPG, PNG or WebP'));
  },
});

export const uploadBookImages = upload.array('images', UPLOAD_LIMITS.maxFiles);

// The Content-Type header is client-controlled, so also check the file's magic bytes.
const SIGNATURES = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (b) => b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP',
};

export function verifyImageSignatures(req, _res, next) {
  for (const file of req.files ?? []) {
    const check = SIGNATURES[file.mimetype];
    if (!check || file.buffer.length < 12 || !check(file.buffer)) {
      throw ApiError.badRequest(`"${file.originalname}" is not a valid image file`);
    }
  }
  next();
}
