import jwt from 'jsonwebtoken';
import { AUTH_COOKIE } from '../config/constants.js';
import { env } from '../config/env.js';

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
    algorithm: 'HS256',
  });
}

export function verifyToken(token) {
  // Pin the algorithm so a token signed with "none" or another alg is rejected.
  return jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
}

const cookieOptions = {
  httpOnly: true, // not readable from JS, so an XSS bug cannot steal the session
  secure: env.isProduction, // HTTPS only in production
  sameSite: 'lax', // not sent on cross-site POSTs – basic CSRF protection
  path: '/',
};

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE, token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions);
}
