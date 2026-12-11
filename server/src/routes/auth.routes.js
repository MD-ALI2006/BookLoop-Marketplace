import { Router } from 'express';
import { login, logout, me, register, updateMe } from '../controllers/auth.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema, updateMeSchema } from '../utils/validation.js';

const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), register);
router.post('/login', authLimiter, validate({ body: loginSchema }), login);
router.post('/logout', logout);
router.get('/me', optionalAuth, me);
router.patch('/me', requireAuth, validate({ body: updateMeSchema }), updateMe);

export default router;
