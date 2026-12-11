import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const BCRYPT_ROUNDS = 12;

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    // Never returned by default – must be explicitly selected with .select('+password').
    password: { type: String, required: true, select: false },
    college: { type: String, trim: true, maxlength: 100, default: '' },
    // 10-digit Indian mobile number, normalised by the request schema. Private: shared only with
    // the other side of an accepted request. Accounts created before phones were added have ''.
    phone: { type: String, trim: true, maxlength: 10, default: '' },
    // Books this user saved for later (wishlist). Only ever returned to the user themself.
    saved: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Book' }], default: [] },
    // Books waiting to be requested together at checkout. Also private to the user.
    cart: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Book' }], default: [] },
    // When the user agreed to the Terms of Service and Privacy Policy at sign-up.
    acceptedTermsAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  },
);

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

export const User = mongoose.model('User', userSchema);
