import { Router } from 'express';
import { listSaved, saveBook, unsaveBook } from '../controllers/saved.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../utils/validation.js';

const router = Router();

router.use(requireAuth);

router.get('/', listSaved);
router.put('/:id', validate({ params: idParams }), saveBook); // PUT: idempotent "make it saved"
router.delete('/:id', validate({ params: idParams }), unsaveBook);

export default router;
