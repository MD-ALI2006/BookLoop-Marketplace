import { Notification } from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';

const PAGE = 30;

/** The user's newest notifications and how many are unread. */
export async function listNotifications(req, res) {
  const [items, unread] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(PAGE),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);
  res.json({ items, unread });
}

/** Marks one notification read. Only the owner's own notifications match, so others 404. */
export async function markRead(req, res) {
  const updated = await Notification.findOneAndUpdate(
    { _id: req.valid.params.id, user: req.user._id },
    { read: true },
    { new: true },
  );
  if (!updated) throw ApiError.notFound('Notification not found');
  const unread = await Notification.countDocuments({ user: req.user._id, read: false });
  res.json({ notification: updated, unread });
}

export async function markAllRead(req, res) {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ unread: 0 });
}
