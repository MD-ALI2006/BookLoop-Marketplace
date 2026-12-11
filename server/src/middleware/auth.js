import { AUTH_COOKIE } from '../config/constants.js';
import { User } from '../models/User.js';
import { verifyToken } from '../services/token.service.js';
import { ApiError } from '../utils/ApiError.js';

async function resolveUser(req) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) return null;
  try {
    const { sub } = verifyToken(token);
    return await User.findById(sub);
  } catch {
    return null; // expired / tampered token is treated as signed out
  }
}

/** Rejects the request with 401 unless a valid session cookie is present. */
export async function requireAuth(req, _res, next) {
  const user = await resolveUser(req);
  if (!user) throw ApiError.unauthorized();
  req.user = user;
  next();
}

/** Attaches req.user when signed in, but never rejects. */
export async function optionalAuth(req, _res, next) {
  req.user = await resolveUser(req);
  next();
}
