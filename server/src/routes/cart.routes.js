import { Router } from 'express';
import { addToCart, checkout, listCart, removeFromCart } from '../controllers/cart.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { checkoutSchema, idParams } from '../utils/validation.js';

const router = Router();

router.use(requireAuth);

router.get('/', listCart);
router.post('/checkout', validate({ body: checkoutSchema }), checkout);
router.put('/:id', validate({ params: idParams }), addToCart); // PUT: idempotent "make it in the cart"
router.delete('/:id', validate({ params: idParams }), removeFromCart);

export default router;
