import { MAX_CART_ITEMS } from '../config/constants.js';
import { Book } from '../models/Book.js';
import { BuyRequest } from '../models/BuyRequest.js';
import { User } from '../models/User.js';
import { notices, notify } from '../services/notification.service.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * The cart collects books from any number of sellers. BookLoop has no online payment (books
 * are paid for in person at pickup), so checking out sends one buy request per book at once.
 */

/** Cart contents in the order they were added. Books deleted since are dropped silently. */
export async function listCart(req, res) {
  const user = await User.findById(req.user._id).populate({
    path: 'cart',
    select: '-views',
    populate: { path: 'seller', select: 'name college' },
  });

  const books = user.cart.filter(Boolean);
  if (books.length !== user.cart.length) {
    await User.updateOne({ _id: user._id }, { $set: { cart: books.map((b) => b._id) } });
  }
  res.json({ items: books.map((b) => b.toJSON()) });
}

export async function addToCart(req, res) {
  const { id } = req.valid.params;
  const book = await Book.findById(id).select('seller status');
  if (!book) throw ApiError.notFound('This listing does not exist or was removed');
  if (book.seller.equals(req.user._id)) throw ApiError.badRequest('You cannot add your own book to the cart');
  if (book.status !== 'available') throw ApiError.conflict('This book is no longer available');

  const alreadyIn = req.user.cart.some((c) => c.equals(id));
  if (!alreadyIn && req.user.cart.length >= MAX_CART_ITEMS) {
    throw ApiError.badRequest(`Your cart can hold up to ${MAX_CART_ITEMS} books. Check out or remove some first.`);
  }

  // $addToSet keeps adding idempotent: a double-click never adds the book twice.
  const user = await User.findByIdAndUpdate(req.user._id, { $addToSet: { cart: id } }, { new: true });
  res.json({ cart: user.cart });
}

export async function removeFromCart(req, res) {
  const user = await User.findByIdAndUpdate(req.user._id, { $pull: { cart: req.valid.params.id } }, { new: true });
  res.json({ cart: user.cart });
}

/**
 * Sends a buy request (at the asking price, with the optional message) for every book in the
 * cart. Books that can't be requested are reported in `skipped` with the reason instead of
 * failing the whole checkout. Every book that was processed leaves the cart.
 */
export async function checkout(req, res) {
  const { message } = req.body;
  const ids = req.user.cart;
  if (!ids.length) throw ApiError.badRequest('Your cart is empty');

  const books = await Book.find({ _id: { $in: ids } }).select('title seller status');
  const byId = new Map(books.map((b) => [String(b._id), b]));

  const placed = [];
  const skipped = [];
  for (const id of ids) {
    const book = byId.get(String(id));
    if (!book) {
      skipped.push({ bookId: id, title: null, reason: 'The seller removed this listing' });
      continue;
    }
    const summary = { bookId: book._id, title: book.title };
    if (book.seller.equals(req.user._id)) {
      skipped.push({ ...summary, reason: 'This is your own listing' });
      continue;
    }
    if (book.status !== 'available') {
      skipped.push({ ...summary, reason: 'Someone else got it first' });
      continue;
    }
    try {
      const request = await BuyRequest.create({ book: book._id, buyer: req.user._id, seller: book.seller, message });
      placed.push({ ...summary, requestId: request._id });
      await notify(book.seller, notices.requestReceived(req.user.name, book.title));
    } catch (err) {
      if (err?.code !== 11000) throw err;
      skipped.push({ ...summary, reason: 'You already have an open request for it' });
    }
  }

  const user = await User.findByIdAndUpdate(req.user._id, { $pullAll: { cart: ids } }, { new: true });
  res.status(placed.length ? 201 : 200).json({ placed, skipped, cart: user.cart });
}
