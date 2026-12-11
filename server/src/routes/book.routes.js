import { Router } from 'express';
import {
  createBook,
  deleteBook,
  getBook,
  listBooks,
  listMyBooks,
  replacePhotos,
  similarBooks,
  updateBook,
} from '../controllers/book.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { uploadBookImages, verifyImageSignatures } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  createBookSchema,
  idParams,
  listBooksQuery,
  replacePhotosSchema,
  updateBookSchema,
} from '../utils/validation.js';

const router = Router();

router.get('/', validate({ query: listBooksQuery }), listBooks);
router.get('/mine', requireAuth, listMyBooks); // must be declared before '/:id'
router.get('/:id', optionalAuth, validate({ params: idParams }), getBook);
router.get('/:id/similar', validate({ params: idParams }), similarBooks);

router.post(
  '/',
  requireAuth,
  uploadBookImages, // parse multipart first (fields + files in memory)
  verifyImageSignatures,
  validate({ body: createBookSchema }),
  createBook,
);
router.patch('/:id', requireAuth, validate({ params: idParams, body: updateBookSchema }), updateBook);
router.put(
  '/:id/photos',
  requireAuth,
  uploadBookImages,
  verifyImageSignatures,
  validate({ params: idParams, body: replacePhotosSchema }),
  replacePhotos,
);
router.delete('/:id', requireAuth, validate({ params: idParams }), deleteBook);

export default router;
