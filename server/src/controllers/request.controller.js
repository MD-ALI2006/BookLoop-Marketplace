import { CONTACT_VISIBLE_STATUS } from '../config/constants.js';
import { Book } from '../models/Book.js';
import { BuyRequest } from '../models/BuyRequest.js';
import { User } from '../models/User.js';
import { notices, notify } from '../services/notification.service.js';
import { ApiError } from '../utils/ApiError.js';

const BOOK_FIELDS = 'title author price images status condition purchaseYear';
const PERSON_FIELDS = 'name college email phone';

/**
 * Contact details are private until a request is accepted: only then (and after the sale
 * completes) does each side see the other's email address and phone number.
 */
function withContact(request, counterpartKey) {
  const person = request[counterpartKey];
  if (!person) return request;
  const { email, phone, ...rest } = person;
  return {
    ...request,
    [counterpartKey]: CONTACT_VISIBLE_STATUS.includes(request.status) ? { ...rest, email, phone } : rest,
  };
}

export async function createRequest(req, res) {
  const { bookId, message, offerPrice } = req.body;

  const book = await Book.findById(bookId).select('title seller status price');
  if (!book) throw ApiError.notFound('This listing does not exist or was removed');
  if (book.seller.equals(req.user._id)) throw ApiError.badRequest('You cannot request your own book');
  if (book.status !== 'available') throw ApiError.conflict('This book is no longer available');
  // An offer is a request to pay less. Anything above the asking price is almost always a typo,
  // and it would be recorded as the price paid once the sale completes.
  if (offerPrice !== undefined && offerPrice > book.price) {
    throw ApiError.badRequest('Some fields need attention', {
      fields: { offerPrice: `Your offer can’t be more than the asking price of ₹${book.price}` },
    });
  }

  try {
    const request = await BuyRequest.create({
      book: book._id,
      buyer: req.user._id,
      seller: book.seller,
      message,
      offerPrice,
    });
    // Requested directly, so it no longer needs to wait in the cart.
    await User.updateOne({ _id: req.user._id }, { $pull: { cart: book._id } });
    await notify(book.seller, notices.requestReceived(req.user.name, book.title));
    res.status(201).json({ request });
  } catch (err) {
    if (err?.code === 11000) throw ApiError.conflict('You already have an open request for this book');
    throw err;
  }
}

export async function listIncoming(req, res) {
  const requests = await BuyRequest.find({ seller: req.user._id })
    .sort({ createdAt: -1 })
    .populate('book', BOOK_FIELDS)
    .populate('buyer', PERSON_FIELDS)
    .lean();
  res.json({ items: requests.map((r) => withContact(r, 'buyer')) });
}

export async function listOutgoing(req, res) {
  const requests = await BuyRequest.find({ buyer: req.user._id })
    .sort({ createdAt: -1 })
    .populate('book', BOOK_FIELDS)
    .populate('seller', PERSON_FIELDS)
    .lean();
  res.json({ items: requests.map((r) => withContact(r, 'seller')) });
}

/**
 * Purchase history: books this user bought (requests the seller completed by marking the
 * book sold), newest first, with the details captured at the time of sale and the seller's
 * contact details. `book` is null if the seller has since deleted the listing.
 */
export async function listPurchases(req, res) {
  const purchases = await BuyRequest.find({ buyer: req.user._id, status: 'completed' })
    .sort({ 'purchase.completedAt': -1 })
    .populate('book', '_id')
    .populate('seller', PERSON_FIELDS)
    .lean();
  res.json({ items: purchases.map((r) => withContact(r, 'seller')) });
}

/** Counts for the header badge: requests waiting for this user's reply. */
export async function requestSummary(req, res) {
  const pendingIncoming = await BuyRequest.countDocuments({ seller: req.user._id, status: 'pending' });
  res.json({ pendingIncoming });
}

export async function updateRequest(req, res) {
  const { status } = req.body;
  const request = await BuyRequest.findById(req.valid.params.id);
  if (!request) throw ApiError.notFound('Request not found');

  const isBuyer = request.buyer.equals(req.user._id);
  const isSeller = request.seller.equals(req.user._id);

  if (status === 'cancelled' && !isBuyer) throw ApiError.forbidden('Only the buyer can cancel a request');
  if (status !== 'cancelled' && !isSeller) throw ApiError.forbidden('Only the seller can respond to a request');
  if (request.status !== 'pending') throw ApiError.conflict(`This request is already ${request.status}`);

  if (status === 'accepted') {
    // Atomic guard: only one request can reserve the book, even under concurrent accepts.
    const reserved = await Book.findOneAndUpdate(
      { _id: request.book, status: 'available' },
      { status: 'reserved' },
    );
    if (!reserved) throw ApiError.conflict('This book is no longer available');

    const accepted = await BuyRequest.findOneAndUpdate(
      { _id: request._id, status: 'pending' },
      { status: 'accepted' },
      { new: true },
    );
    if (!accepted) {
      await Book.updateOne({ _id: request.book }, { status: 'available' });
      throw ApiError.conflict('This request changed while you were responding. Refresh and try again.');
    }

    // The book is spoken for: close the other open requests and let those buyers know.
    const others = await BuyRequest.find({ book: request.book, status: 'pending', _id: { $ne: request._id } }).select('buyer');
    await BuyRequest.updateMany(
      { _id: { $in: others.map((o) => o._id) }, status: 'pending' },
      { status: 'declined' },
    );
    await notify(request.buyer, notices.requestAccepted(req.user.name, reserved.title));
    await notify(others.map((o) => o.buyer), notices.boughtByOther(reserved.title));
    return res.json({ request: accepted });
  }

  const updated = await BuyRequest.findOneAndUpdate(
    { _id: request._id, status: 'pending' },
    { status },
    { new: true },
  );
  if (!updated) throw ApiError.conflict('This request changed while you were responding. Refresh and try again.');

  const book = await Book.findById(request.book).select('title');
  if (book) {
    if (status === 'declined') await notify(request.buyer, notices.requestDeclined(req.user.name, book.title));
    if (status === 'cancelled') await notify(request.seller, notices.requestCancelled(req.user.name, book.title));
  }
  res.json({ request: updated });
}
