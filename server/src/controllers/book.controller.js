import { Book } from '../models/Book.js';
import { BuyRequest } from '../models/BuyRequest.js';
import { User } from '../models/User.js';
import { deleteImages, saveImages } from '../services/image.service.js';
import { notices, notify } from '../services/notification.service.js';
import { completeSale, reopenSale } from '../services/sale.service.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';

/**
 * Purchase snapshots point at the listing's cover file, so a photo a buyer's purchase
 * history still shows must survive the listing being edited or deleted.
 */
async function withoutPurchasedImages(images) {
  if (!images.length) return images;
  const inUse = await BuyRequest.distinct('purchase.image.publicId', {
    status: 'completed',
    'purchase.image.publicId': { $in: images.map((img) => img.publicId) },
  });
  return images.filter((img) => !inUse.includes(img.publicId));
}

const SELLER_PUBLIC_FIELDS = 'name college createdAt';
const MAX_IMAGES = 4;

const SORTS = {
  newest: { createdAt: -1 },
  'price-asc': { price: 1, createdAt: -1 },
  'price-desc': { price: -1, createdAt: -1 },
};

export async function listBooks(req, res) {
  const { q, category, condition, minPrice, maxPrice, sort, page, limit } = req.valid.query;

  const filter = { status: 'available' };
  if (category) filter.category = category;
  if (condition) filter.condition = condition;
  if (minPrice != null || maxPrice != null) {
    filter.price = {};
    if (minPrice != null) filter.price.$gte = minPrice;
    if (maxPrice != null) filter.price.$lte = maxPrice;
  }
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: pattern }, { author: pattern }, { isbn: pattern }];
  }

  const [items, total] = await Promise.all([
    Book.find(filter)
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-views')
      .populate('seller', SELLER_PUBLIC_FIELDS)
      .lean(),
    Book.countDocuments(filter),
  ]);

  res.json({ items, page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });
}

export async function listMyBooks(req, res) {
  const books = await Book.find({ seller: req.user._id }).sort({ createdAt: -1 }).lean();

  // Attach the number of pending requests per book for the dashboard.
  const counts = await BuyRequest.aggregate([
    { $match: { seller: req.user._id, status: 'pending' } },
    { $group: { _id: '$book', count: { $sum: 1 } } },
  ]);
  const byBook = new Map(counts.map((c) => [String(c._id), c.count]));

  res.json({ items: books.map((b) => ({ ...b, pendingRequests: byBook.get(String(b._id)) ?? 0 })) });
}

export async function getBook(req, res) {
  const book = await Book.findById(req.valid.params.id).populate('seller', SELLER_PUBLIC_FIELDS).lean();
  if (!book) throw ApiError.notFound('This listing does not exist or was removed');

  const isOwner = Boolean(req.user && String(book.seller._id) === String(req.user._id));
  let myRequest = null;
  if (req.user && !isOwner) {
    myRequest = await BuyRequest.findOne({ book: book._id, buyer: req.user._id })
      .sort({ createdAt: -1 })
      .select('status offerPrice createdAt')
      .lean();
  }

  if (!isOwner) {
    // Count interest for the seller. Atomic $inc, so concurrent views never lose counts.
    await Book.updateOne({ _id: book._id }, { $inc: { views: 1 } });
    delete book.views; // only the seller sees view counts
  }

  res.json({ book, viewer: { isOwner, myRequest } });
}

/** Up to 4 other available books in the same category, closest in price first. */
export async function similarBooks(req, res) {
  const book = await Book.findById(req.valid.params.id).select('category price').lean();
  if (!book) throw ApiError.notFound('This listing does not exist or was removed');

  const items = await Book.aggregate([
    { $match: { _id: { $ne: book._id }, category: book.category, status: 'available' } },
    { $addFields: { priceGap: { $abs: { $subtract: ['$price', book.price] } } } },
    { $sort: { priceGap: 1, createdAt: -1 } },
    { $limit: 4 },
    { $project: { priceGap: 0, views: 0, __v: 0 } },
  ]);

  res.json({ items });
}

export async function createBook(req, res) {
  if (!req.files?.length) {
    throw ApiError.badRequest('Some fields need attention', {
      fields: { images: 'Add at least one photo of the book' },
    });
  }

  const images = await saveImages(req.files);
  try {
    const book = await Book.create({ ...req.body, images, seller: req.user._id });
    res.status(201).json({ book });
  } catch (err) {
    await deleteImages(images); // roll back uploads if the DB write fails
    throw err;
  }
}

async function findOwnedBook(id, user) {
  const book = await Book.findById(id);
  if (!book) throw ApiError.notFound('This listing does not exist or was removed');
  if (!book.seller.equals(user._id)) throw ApiError.forbidden('You can only change your own listings');
  return book;
}

export async function updateBook(req, res) {
  const book = await findOwnedBook(req.valid.params.id, req.user);
  const { mrp, ...changes } = req.body;
  const previousStatus = book.status;
  book.set(changes);
  if (mrp === null) book.mrp = undefined; // explicit clear
  else if (mrp !== undefined) book.mrp = mrp;
  await book.save();

  // Marking a book sold completes the sale with the accepted buyer (it enters their purchase
  // history); moving it out of "sold" again undoes that.
  if (book.status !== previousStatus) {
    if (book.status === 'sold') await completeSale(book);
    else if (previousStatus === 'sold') await reopenSale(book);
  }
  res.json({ book });
}

/**
 * Replace a listing's photos in one step: keep the listed existing images (in that order),
 * append any newly uploaded files, and delete whatever was dropped. An optional `order`
 * (kept publicIds and `new:<i>` tokens) places every photo explicitly instead.
 */
export async function replacePhotos(req, res) {
  const book = await findOwnedBook(req.valid.params.id, req.user);
  const { keep, order } = req.valid.body;
  const files = req.files ?? [];

  const existing = new Map(book.images.map((img) => [img.publicId, img]));
  if (new Set(keep).size !== keep.length || keep.some((id) => !existing.has(id))) {
    throw ApiError.badRequest('Some of the photos to keep do not belong to this listing');
  }

  const total = keep.length + files.length;
  if (total < 1) {
    throw ApiError.badRequest('Some fields need attention', { fields: { images: 'Keep at least one photo' } });
  }
  if (total > MAX_IMAGES) {
    throw ApiError.badRequest('Some fields need attention', {
      fields: { images: `A listing can have up to ${MAX_IMAGES} photos` },
    });
  }

  // Checked before anything is uploaded, so a bad order never leaves orphaned files behind.
  const newTokens = files.map((_, i) => `new:${i}`);
  if (order) {
    const expected = new Set([...keep, ...newTokens]);
    if (order.length !== expected.size || new Set(order).size !== order.length || order.some((t) => !expected.has(t))) {
      throw ApiError.badRequest('The photo order must list every kept and new photo exactly once');
    }
  }

  const added = await saveImages(files);
  const removed = book.images.filter((img) => !keep.includes(img.publicId));
  const byToken = new Map([
    ...keep.map((id) => [id, existing.get(id).toObject()]),
    ...added.map((img, i) => [newTokens[i], img]),
  ]);
  book.images = (order ?? [...keep, ...newTokens]).map((token) => byToken.get(token));

  try {
    await book.save();
  } catch (err) {
    await deleteImages(added);
    throw err;
  }
  await deleteImages(await withoutPurchasedImages(removed)); // only after the DB points at the new set

  res.json({ book });
}

export async function deleteBook(req, res) {
  const book = await findOwnedBook(req.valid.params.id, req.user);
  const open = await BuyRequest.find({ book: book._id, status: 'pending' }).select('buyer');
  await BuyRequest.updateMany({ _id: { $in: open.map((r) => r._id) }, status: 'pending' }, { status: 'cancelled' });
  await notify(open.map((r) => r.buyer), notices.listingRemoved(book.title));
  await User.updateMany(
    { $or: [{ saved: book._id }, { cart: book._id }] },
    { $pull: { saved: book._id, cart: book._id } },
  );
  await book.deleteOne();
  await deleteImages(await withoutPurchasedImages(book.images));
  res.status(204).end();
}
