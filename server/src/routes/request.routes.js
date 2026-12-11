import { Router } from 'express';
import {
  createRequest,
  listIncoming,
  listPurchases,
  listOutgoing,
  requestSummary,
  updateRequest,
} from '../controllers/request.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createRequestSchema, idParams, updateRequestSchema } from '../utils/validation.js';

const router = Router();

router.use(requireAuth); // every request route needs a signed-in user

router.post('/', validate({ body: createRequestSchema }), createRequest);
router.get('/summary', requestSummary);
router.get('/incoming', listIncoming);
router.get('/outgoing', listOutgoing);
router.get('/purchases', listPurchases);
router.patch('/:id', validate({ params: idParams, body: updateRequestSchema }), updateRequest);

export default router;
