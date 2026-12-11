import mongoose from 'mongoose';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export function notFound(req, _res, next) {
  next(ApiError.notFound(`No route for ${req.method} ${req.originalUrl}`));
}

/** Converts known error types into ApiErrors with a sensible status code. */
function normalise(err) {
  if (err instanceof ApiError) return err;

  if (err instanceof ZodError) {
    const fields = {};
    for (const issue of err.issues) {
      const key = issue.path.join('.') || '_';
      fields[key] ??= issue.message;
    }
    return ApiError.badRequest('Some fields need attention', { fields });
  }

  if (err instanceof multer.MulterError) {
    const messages = {
      LIMIT_FILE_SIZE: 'Each image must be 5 MB or smaller',
      LIMIT_FILE_COUNT: 'You can upload up to 4 images',
      LIMIT_UNEXPECTED_FILE: 'Unexpected file field',
    };
    return ApiError.badRequest(messages[err.code] ?? err.message);
  }

  if (err instanceof mongoose.Error.CastError) return ApiError.badRequest('Invalid id');

  if (err instanceof mongoose.Error.ValidationError) {
    const fields = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
    return ApiError.badRequest('Some fields need attention', { fields });
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern ?? {})[0];
    if (field === 'email') return ApiError.conflict('An account with this email already exists');
    return ApiError.conflict('This already exists');
  }

  // body-parser: malformed JSON or payload too large
  if (err?.type === 'entity.parse.failed') return ApiError.badRequest('Malformed JSON body');
  if (err?.type === 'entity.too.large') return new ApiError(413, 'Request body is too large');

  // http-errors from Express internals, e.g. express.static's 404 for a missing upload.
  const status = err?.statusCode ?? err?.status;
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    return new ApiError(status, status === 404 ? 'File not found' : err.expose ? err.message : 'Bad request');
  }

  return null;
}

// Express recognises error handlers by their 4-argument signature – keep `_next`.
export function errorHandler(err, req, res, _next) {
  const known = normalise(err);
  const status = known?.status ?? 500;

  if (!known) {
    // Unexpected: log everything server-side, reveal nothing client-side.
    console.error(`[${req.method} ${req.originalUrl}]`, err);
  }

  const body = {
    error: {
      message: known?.message ?? 'Something went wrong on our side. Try again.',
      ...(known?.details ?? {}),
    },
  };
  if (!env.isProduction && !known) body.error.stack = err.stack;

  res.status(status).json(body);
}
