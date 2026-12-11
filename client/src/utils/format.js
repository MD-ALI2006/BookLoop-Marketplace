const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatPrice(value) {
  return value === 0 ? 'Free' : rupees.format(value);
}

/** Percentage saved versus MRP, or null when it is not meaningful. */
export function savingPercent(price, mrp) {
  if (!mrp || mrp <= price) return null;
  return Math.round(((mrp - price) / mrp) * 100);
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const UNITS = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

export function timeAgo(date) {
  const seconds = (new Date(date).getTime() - Date.now()) / 1000;
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return 'just now';
}

export function formatDate(date) {
  return new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

/** "9845012345" → "+91 98450 12345". Anything unexpected is returned as it is. */
export function formatPhone(phone = '') {
  return /^\d{10}$/.test(phone) ? `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` : phone;
}

/** How old a book is, from the year the seller got it: "Under a year old", "About 3 years old". */
export function bookAge(purchaseYear, now = new Date()) {
  if (!purchaseYear) return null;
  const years = now.getFullYear() - purchaseYear;
  if (years <= 0) return 'Under a year old';
  if (years === 1) return 'About 1 year old';
  return `About ${years} years old`;
}
