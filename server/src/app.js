import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { sanitizeBody } from './middleware/sanitize.js';
import apiRoutes from './routes/index.js';
import { CATALOG_DIR, UPLOAD_DIR } from './services/image.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, '../../client/dist');

/** Builds the Express app without listening, so tests can drive it with supertest. */
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('etag', false); // static files still get ETags from express.static
  // Behind a proxy (Render, Railway, Nginx) this makes req.ip and secure cookies correct.
  if (env.isProduction) app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // Allow images from Cloudinary and fonts from Google Fonts in the built client.
          'img-src': ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'],
          'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          'font-src': ["'self'", 'https://fonts.gstatic.com'],
        },
      },
    }),
  );
  app.use(
    cors({
      origin(origin, cb) {
        // Same-origin requests and tools like curl send no Origin header.
        if (!origin || env.clientOrigins.includes(origin)) return cb(null, true);
        cb(null, false);
      },
      credentials: true,
    }),
  );
  app.use(compression());
  if (!env.isTest) app.use(morgan(env.isProduction ? 'combined' : 'dev'));

  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());
  app.use(sanitizeBody);

  // Locally stored images (fallback when Cloudinary is not configured).
  app.use(
    '/uploads',
    express.static(UPLOAD_DIR, {
      maxAge: '7d',
      immutable: true, // filenames are random UUIDs, so they never change
      fallthrough: false,
    }),
  );

  // Catalogue covers shipped with the app (see server/catalog/README.md).
  app.use('/catalog', express.static(CATALOG_DIR, { maxAge: '30d', fallthrough: false }));

  // API responses depend on who is signed in, so browsers and proxies must never cache them
  // (otherwise a stale "signed out" /auth/me can be served after logging in).
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', apiLimiter, apiRoutes);
  app.use('/api', notFound);

  // In production, Express also serves the built React app (single deployable unit).
  if (env.isProduction && fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST, { maxAge: '1y', index: false }));
    app.get(/^(?!\/api|\/uploads|\/catalog).*/, (_req, res) => {
      res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
