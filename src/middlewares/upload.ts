import multer from 'multer';

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export const uploadReceiptMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB max (same as Laravel validation)
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      cb(new Error('INVALID_FILE_TYPE: Format gambar harus jpg, jpeg, png, atau webp'));
      return;
    }
    cb(null, true);
  },
});
