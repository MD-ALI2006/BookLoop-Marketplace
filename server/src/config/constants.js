// Shared enums. Keep in sync with client/src/utils/constants.js.
export const CATEGORIES = [
  'Engineering',
  'Computer Science',
  'Medical',
  'Commerce',
  'Science',
  'Competitive exams',
  'Fiction',
  'Non-fiction',
  'Other',
];

export const CONDITIONS = ['like-new', 'good', 'fair', 'worn'];

export const BOOK_STATUS = ['available', 'reserved', 'sold'];

// completed = the seller marked the book sold to this buyer; it then appears in the buyer's purchases.
export const REQUEST_STATUS = ['pending', 'accepted', 'declined', 'cancelled', 'completed'];

// Requests whose two sides can see each other's email and phone.
export const CONTACT_VISIBLE_STATUS = ['accepted', 'completed'];

export const MAX_CART_ITEMS = 20;

export const NOTIFICATION_TYPES = [
  'request_received', // seller: someone wants your book
  'request_accepted', // buyer: seller accepted, contact details unlocked
  'request_declined', // buyer: seller declined, or the book went to someone else
  'request_cancelled', // seller: buyer withdrew, or buyer: seller removed the listing
  'purchase_completed', // buyer: the book is now in your purchases
];

// Oldest year accepted for "year bought" on a listing.
export const MIN_BOOK_YEAR = 1950;

export const UPLOAD_LIMITS = {
  maxFiles: 4,
  maxFileSizeBytes: 5 * 1024 * 1024,
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
};

export const AUTH_COOKIE = 'bl_token';
