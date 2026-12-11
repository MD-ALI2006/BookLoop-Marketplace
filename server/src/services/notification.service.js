import { Notification } from '../models/Notification.js';

const firstName = (name = '') => name.split(' ')[0] || 'Someone';
const quoted = (title = '') => `“${title.length > 80 ? `${title.slice(0, 79)}…` : title}”`;

/**
 * Notification texts, one per event. Each returns { type, message, link }.
 * Messages never contain email addresses or phone numbers.
 */
export const notices = {
  requestReceived: (buyerName, title) => ({
    type: 'request_received',
    message: `${firstName(buyerName)} wants to buy ${quoted(title)}.`,
    link: '/dashboard?tab=received',
  }),
  requestAccepted: (sellerName, title) => ({
    type: 'request_accepted',
    message: `${firstName(sellerName)} accepted your request for ${quoted(title)}. Their email and phone number are now in My books.`,
    link: '/dashboard?tab=sent',
  }),
  requestDeclined: (sellerName, title) => ({
    type: 'request_declined',
    message: `${firstName(sellerName)} declined your request for ${quoted(title)}.`,
    link: '/dashboard?tab=sent',
  }),
  boughtByOther: (title) => ({
    type: 'request_declined',
    message: `${quoted(title)} went to another buyer.`,
    link: '/dashboard?tab=sent',
  }),
  requestCancelled: (buyerName, title) => ({
    type: 'request_cancelled',
    message: `${firstName(buyerName)} cancelled their request for ${quoted(title)}.`,
    link: '/dashboard?tab=received',
  }),
  listingRemoved: (title) => ({
    type: 'request_cancelled',
    message: `The seller removed ${quoted(title)}, so your request was closed.`,
    link: '/dashboard?tab=sent',
  }),
  purchaseCompleted: (title) => ({
    type: 'purchase_completed',
    message: `${quoted(title)} is now in your purchases.`,
    link: '/dashboard?tab=purchases',
  }),
};

/**
 * Creates notifications for one or more users. A failure here is logged, never thrown:
 * the action that triggered it (accepting a request, selling a book…) has already happened
 * and must not be reported as failed because a notification couldn't be written.
 */
export async function notify(userIds, notice) {
  const ids = (Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean);
  if (!ids.length) return;
  try {
    await Notification.insertMany(ids.map((user) => ({ user, ...notice })));
  } catch (err) {
    console.error('Could not create notification:', err.message);
  }
}
