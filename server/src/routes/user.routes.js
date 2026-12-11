import { Router } from 'express';
import { getSeller } from '../controllers/user.controller.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../utils/validation.js';

const router = Router();

router.get('/:id', validate({ params: idParams }), getSeller);

export default router;
