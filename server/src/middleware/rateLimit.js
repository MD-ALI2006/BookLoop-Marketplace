import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

const message = { error: { message: 'Too many requests. Try again in a few minutes.' } };

// Broad limit for the whole API.
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message,
  skip: () => env.isTest,
});

// Tight limit on sign-in / sign-up to slow down credential stuffing and brute force.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { message: 'Too many sign-in attempts. Try again in 15 minutes.' } },
  skip: () => env.isTest,
});
