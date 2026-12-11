import { Book } from '../models/Book.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

const MAX_SAVED = 200;

/** Saved books, most recently saved first. Silently drops books that were deleted since. */
export async function listSaved(req, res) {
  const user = await User.findById(req.user._id).populate({
    path: 'saved',
    select: '-views',
    populate: { path: 'seller', select: 'name college' },
  });

  const books = user.saved.filter(Boolean);
  if (books.length !== user.saved.length) {
    await User.updateOne({ _id: user._id }, { $set: { saved: books.map((b) => b._id) } });
  }

  res.json({ items: books.map((b) => b.toJSON()).reverse() });
}

export async function saveBook(req, res) {
  const { id } = req.valid.params;
  if (!(await Book.exists({ _id: id }))) throw ApiError.notFound('This listing does not exist or was removed');
  if (req.user.saved.length >= MAX_SAVED && !req.user.saved.some((s) => s.equals(id))) {
    throw ApiError.badRequest(`You can save up to ${MAX_SAVED} books. Remove a few first.`);
  }

  // $addToSet makes saving idempotent: double-clicks never create duplicates.
  const user = await User.findByIdAndUpdate(req.user._id, { $addToSet: { saved: id } }, { new: true });
  res.json({ saved: user.saved });
}

export async function unsaveBook(req, res) {
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $pull: { saved: req.valid.params.id } },
    { new: true },
  );
  res.json({ saved: user.saved });
}
