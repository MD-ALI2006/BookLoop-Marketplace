import mongoose from 'mongoose';
import { NOTIFICATION_TYPES } from '../config/constants.js';

const NINETY_DAYS = 60 * 60 * 24 * 90;

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    message: { type: String, required: true, trim: true, maxlength: 300 },
    // In-app path to open when the notification is clicked, e.g. /dashboard?tab=received.
    link: { type: String, trim: true, maxlength: 200, default: '' },
    read: { type: Boolean, default: false },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        delete ret.user;
        return ret;
      },
    },
  },
);

// A user's newest notifications, and their unread count.
notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, read: 1 });
// Old notifications clean themselves up.
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: NINETY_DAYS });

export const Notification = mongoose.model('Notification', notificationSchema);
