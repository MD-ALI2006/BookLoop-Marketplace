// Keep in sync with server/src/config/constants.js.
export const APP_NAME = import.meta.env.VITE_APP_NAME || 'BookLoop';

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

export const CONDITIONS = [
  { value: 'like-new', label: 'Like new', description: 'No marks, crisp pages, tight binding' },
  { value: 'good', label: 'Good', description: 'Light wear or a few pencil notes' },
  { value: 'fair', label: 'Fair', description: 'Highlighting or a worn cover, all pages intact' },
  { value: 'worn', label: 'Well used', description: 'Heavy notes or loose binding, still readable' },
];

export const CONDITION_LABEL = Object.fromEntries(CONDITIONS.map((c) => [c.value, c.label]));

export const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
];

export const BOOK_STATUS_LABEL = { available: 'Available', reserved: 'Reserved', sold: 'Sold' };

export const REQUEST_STATUS_LABEL = {
  pending: 'Waiting for reply',
  accepted: 'Accepted',
  declined: 'Declined',
  cancelled: 'Cancelled',
  completed: 'Bought',
};

export const MAX_CART_ITEMS = 20;
export const MIN_BOOK_YEAR = 1950;

export const UPLOAD = {
  maxFiles: 4,
  maxBytes: 5 * 1024 * 1024,
  types: ['image/jpeg', 'image/png', 'image/webp'],
};
