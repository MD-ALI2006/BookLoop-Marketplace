import mongoose from 'mongoose';
import { BOOK_STATUS, CATEGORIES, CONDITIONS, MIN_BOOK_YEAR } from '../config/constants.js';

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    // Cloudinary public_id, the local filename when using the disk fallback, or for
    // 'static' the file name of a catalogue cover shipped with the app (server/catalog).
    publicId: { type: String, required: true },
    provider: { type: String, enum: ['cloudinary', 'local', 'static'], required: true },
  },
  { _id: false },
);

const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    author: { type: String, required: true, trim: true, maxlength: 100 },
    isbn: { type: String, trim: true, default: '' },
    edition: { type: String, trim: true, maxlength: 40, default: '' },
    // Year the seller got the book; the UI shows it as the book's age. Optional only so
    // listings created before this field existed stay valid; new listings must provide it.
    purchaseYear: { type: Number, min: MIN_BOOK_YEAR, max: 2100 },
    category: { type: String, enum: CATEGORIES, required: true },
    condition: { type: String, enum: CONDITIONS, required: true },
    price: { type: Number, required: true, min: 0, max: 100000 },
    mrp: { type: Number, min: 0, max: 100000 },
    location: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    images: { type: [imageSchema], default: [] },
    status: { type: String, enum: BOOK_STATUS, default: 'available', index: true },
    // Detail-page views by anyone other than the seller; shown to the seller only.
    views: { type: Number, default: 0, min: 0 },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

// Supports the default browse query: available books, newest first, optionally by category.
bookSchema.index({ status: 1, category: 1, createdAt: -1 });
bookSchema.index({ status: 1, price: 1 });

export const Book = mongoose.model('Book', bookSchema);
