import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './auth.routes.js';
import bookRoutes from './book.routes.js';
import cartRoutes from './cart.routes.js';
import notificationRoutes from './notification.routes.js';
import requestRoutes from './request.routes.js';
import savedRoutes from './saved.routes.js';
import userRoutes from './user.routes.js';

const router = Router();

// Liveness + DB readiness, for load balancers and uptime checks.
router.get('/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({ status: dbReady ? 'ok' : 'degraded', db: dbReady });
});

router.use('/auth', authRoutes);
router.use('/books', bookRoutes);
router.use('/cart', cartRoutes);
router.use('/notifications', notificationRoutes);
router.use('/requests', requestRoutes);
router.use('/saved', savedRoutes);
router.use('/users', userRoutes);

export default router;
