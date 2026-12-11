import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cloudinary } from '../config/cloudinary.js';
import { env } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = path.resolve(__dirname, '../../uploads');
// Catalogue covers committed with the code (served at /catalog). They are shared, read-only
// files, so deleting a listing never removes them.
export const CATALOG_DIR = path.resolve(__dirname, '../../catalog');

const EXT_BY_MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/**
 * Stores images in Cloudinary when it is configured, otherwise on local disk under
 * server/uploads (served at /uploads). Controllers only ever see { url, publicId, provider }.
 */
export async function saveImage(file) {
  if (env.cloudinaryEnabled) {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'bookloop/books',
          resource_type: 'image',
          transformation: [{ width: 1200, height: 1200, crop: 'limit', quality: 'auto', fetch_format: 'auto' }],
        },
        (err, res) => (err ? reject(err) : resolve(res)),
      );
      stream.end(file.buffer);
    });
    return { url: result.secure_url, publicId: result.public_id, provider: 'cloudinary' };
  }

  // Random filename – never trust the original name (path traversal, overwrites, XSS via .html).
  const filename = `${crypto.randomUUID()}.${EXT_BY_MIME[file.mimetype]}`;
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, filename), file.buffer);
  return { url: `/uploads/${filename}`, publicId: filename, provider: 'local' };
}

export async function saveImages(files = []) {
  return Promise.all(files.map(saveImage));
}

export async function deleteImage(image) {
  if (image.provider === 'static') return;
  try {
    if (image.provider === 'cloudinary') {
      await cloudinary.uploader.destroy(image.publicId);
    } else {
      // basename() guarantees we only ever delete inside UPLOAD_DIR.
      await fs.unlink(path.join(UPLOAD_DIR, path.basename(image.publicId)));
    }
  } catch (err) {
    // Orphaned files are not worth failing the user's request over; log and move on.
    console.warn(`Could not delete image ${image.publicId}: ${err.message}`);
  }
}

export async function deleteImages(images = []) {
  await Promise.all(images.map(deleteImage));
}
