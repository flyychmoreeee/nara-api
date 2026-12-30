import multer from 'multer';

const RECEIPT_ALLOWED_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ANNOUNCEMENT_ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export const uploadReceiptMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB max (same as Laravel validation)
  },
  fileFilter: (_req, file, cb) => {
    if (!RECEIPT_ALLOWED_MIMES.has(file.mimetype)) {
      cb(new Error('INVALID_FILE_TYPE: Format gambar harus jpg, jpeg, png, atau webp'));
      return;
    }
    cb(null, true);
  },
});

export const uploadAnnouncementMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max per file (safe for Vercel Serverless request limits)
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    if (!ANNOUNCEMENT_ALLOWED_MIMES.has(file.mimetype)) {
      cb(new Error('INVALID_FILE_TYPE: Format file harus PDF atau gambar (jpg, jpeg, png, webp)'));
      return;
    }
    cb(null, true);
  },
});
