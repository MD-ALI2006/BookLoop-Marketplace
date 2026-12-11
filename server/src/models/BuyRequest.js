import mongoose from 'mongoose';
import { REQUEST_STATUS } from '../config/constants.js';

const buyRequestSchema = new mongoose.Schema(
  {
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    message: { type: String, trim: true, maxlength: 500, default: '' },
    offerPrice: { type: Number, min: 0, max: 100000 },
    status: { type: String, enum: REQUEST_STATUS, default: 'pending' },
    // Snapshot taken when the sale completes, so the buyer's purchase history keeps the
    // details even if the seller later edits or deletes the listing.
    purchase: {
      type: new mongoose.Schema(
        {
          title: String,
          author: String,
          category: String,
          condition: String,
          purchaseYear: Number,
          image: { url: String, publicId: String, provider: String },
          price: Number,
          completedAt: Date,
        },
        { _id: false },
      ),
      default: undefined,
    },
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

// A buyer can have at most one open request per book. Enforced by the database,
// not just application code, so two rapid clicks cannot create duplicates.
buyRequestSchema.index(
  { book: 1, buyer: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } },
);

// Purchase history: a buyer's completed requests, newest first.
buyRequestSchema.index({ buyer: 1, status: 1, 'purchase.completedAt': -1 });

export const BuyRequest = mongoose.model('BuyRequest', buyRequestSchema);
