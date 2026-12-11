import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { clearAuthCookie, setAuthCookie, signToken } from '../services/token.service.js';
import { ApiError } from '../utils/ApiError.js';

// Compared against when the email does not exist, so a failed login takes the same time
// either way and response timing cannot reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync('timing-safe-dummy-password', 12);

const EMAIL_TAKEN = 'An account with this email already exists';

export async function register(req, res) {
  const { name, email, password, phone, college } = req.body;

  if (await User.exists({ email })) throw ApiError.conflict(EMAIL_TAKEN);

  let user;
  try {
    // acceptTerms is guaranteed true by the schema; record when it was given.
    user = await User.create({ name, email, password, phone, college, acceptedTermsAt: new Date() });
  } catch (err) {
    // Two sign-ups with the same email at the same moment: the unique index stops the second.
    if (err?.code === 11000) throw ApiError.conflict(EMAIL_TAKEN);
    throw err;
  }
  setAuthCookie(res, signToken(user.id));
  res.status(201).json({ user });
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');

  const ok = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
  if (!user || !ok) {
    throw ApiError.unauthorized('Email or password is incorrect');
  }

  setAuthCookie(res, signToken(user.id));
  res.json({ user });
}

export function logout(_req, res) {
  clearAuthCookie(res);
  res.status(204).end();
}

/** Update the signed-in user's name, phone or college. */
export async function updateMe(req, res) {
  const user = await User.findByIdAndUpdate(req.user._id, { $set: req.body }, { new: true, runValidators: true });
  res.json({ user });
}

// Returns { user: null } instead of a 401 so the client can check the session on load
// without logging an error for every signed-out visitor.
export function me(req, res) {
  res.json({ user: req.user ?? null });
}
