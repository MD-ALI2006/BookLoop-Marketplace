import { BuyRequest } from '../models/BuyRequest.js';
import { notices, notify } from './notification.service.js';

/**
 * Called when a seller marks a book sold. The accepted request for it becomes "completed" and
 * gets a snapshot of the book, which is what the buyer's purchase history shows. Any requests
 * still pending for the book are declined. Does nothing if no request was accepted (e.g. the
 * book was sold outside BookLoop).
 */
export async function completeSale(book) {
  const request = await BuyRequest.findOne({ book: book._id, status: 'accepted' }).sort({ updatedAt: -1 });

  const waiting = await BuyRequest.find({ book: book._id, status: 'pending' }).select('buyer');
  await BuyRequest.updateMany({ _id: { $in: waiting.map((w) => w._id) }, status: 'pending' }, { status: 'declined' });
  await notify(waiting.map((w) => w.buyer), notices.boughtByOther(book.title));
  if (!request) return null;

  request.status = 'completed';
  request.purchase = {
    title: book.title,
    author: book.author,
    category: book.category,
    condition: book.condition,
    purchaseYear: book.purchaseYear,
    image: book.images[0] ? book.images[0].toObject() : undefined,
    price: request.offerPrice ?? book.price,
    completedAt: new Date(),
  };
  await request.save();
  await notify(request.buyer, notices.purchaseCompleted(book.title));
  return request;
}

/** Called when a sold book is set back to available or reserved: the sale is undone. */
export async function reopenSale(book) {
  await BuyRequest.updateMany(
    { book: book._id, status: 'completed' },
    { $set: { status: 'accepted' }, $unset: { purchase: 1 } },
  );
}
