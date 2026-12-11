import crypto from 'node:crypto';
import { Book } from '../models/Book.js';
import { User } from '../models/User.js';

/**
 * Starter catalogue: ten real books listed by a house account, so a fresh deployment has
 * something to browse. Titles, authors and ISBN-13s were checked against Open Library, and
 * each cover in server/catalog/<isbn>.jpg was checked by eye against its edition.
 * Prices are in rupees; mrp is the printed price of that edition in India (approximate).
 */
export const CATALOG_SELLER = {
  name: 'BookLoop Picks',
  email: 'picks@bookloop.invalid', // .invalid is a reserved domain, so it can never be a real inbox
  college: '',
};

export const CATALOG_BOOKS = [
  {
    isbn: '9780132350884',
    title: 'Clean Code: A Handbook of Agile Software Craftsmanship',
    author: 'Robert C. Martin',
    category: 'Computer Science',
    condition: 'good',
    price: 450,
    mrp: 899,
    edition: '1st',
    description: 'Pearson paperback. Light pencil underlining in the first few chapters; binding is tight.',
  },
  {
    isbn: '9780135957059',
    title: 'The Pragmatic Programmer: Your Journey to Mastery',
    author: 'David Thomas, Andrew Hunt',
    category: 'Computer Science',
    condition: 'like-new',
    price: 650,
    mrp: 1099,
    edition: '20th Anniversary',
    description: 'Read once, no marks. A good companion for anyone starting internships.',
  },
  {
    isbn: '9780262033848',
    title: 'Introduction to Algorithms',
    author: 'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein',
    category: 'Computer Science',
    condition: 'fair',
    price: 700,
    mrp: 1450,
    edition: '3rd',
    description: 'The standard CLRS text. Corners worn and some highlighting in the sorting chapters; all pages intact.',
  },
  {
    isbn: '9780735211292',
    title: 'Atomic Habits',
    author: 'James Clear',
    category: 'Non-fiction',
    condition: 'like-new',
    price: 350,
    mrp: 799,
    edition: '',
    description: 'Hardcover, clean pages. Bought last year and read once.',
  },
  {
    isbn: '9780062316097',
    title: 'Sapiens: A Brief History of Humankind',
    author: 'Yuval Noah Harari',
    category: 'Non-fiction',
    condition: 'good',
    price: 280,
    mrp: 599,
    edition: '',
    description: 'Paperback with a slightly creased spine. No writing inside.',
  },
  {
    isbn: '9780062315007',
    title: 'The Alchemist',
    author: 'Paulo Coelho',
    category: 'Fiction',
    condition: 'good',
    price: 150,
    mrp: 350,
    edition: '25th Anniversary',
    description: 'Paperback in good shape. A quick, easy read.',
  },
  {
    isbn: '9780061120084',
    title: 'To Kill a Mockingbird',
    author: 'Harper Lee',
    category: 'Fiction',
    condition: 'good',
    price: 180,
    mrp: 399,
    edition: '',
    description: 'Harper Perennial Modern Classics paperback. Minor shelf wear on the cover.',
  },
  {
    isbn: '9780451524935',
    title: '1984',
    author: 'George Orwell',
    category: 'Fiction',
    condition: 'worn',
    price: 90,
    mrp: 299,
    edition: '',
    description: 'Signet Classics mass-market paperback. Yellowed pages and a worn cover, but complete and readable.',
  },
  {
    isbn: '9788173711466',
    title: 'Wings of Fire: An Autobiography',
    author: 'A.P.J. Abdul Kalam, Arun Tiwari',
    category: 'Non-fiction',
    condition: 'good',
    price: 120,
    mrp: 275,
    edition: '',
    description: 'Universities Press paperback. Name written on the first page; otherwise clean.',
  },
  {
    isbn: '9780857197689',
    title: 'The Psychology of Money',
    author: 'Morgan Housel',
    category: 'Commerce',
    condition: 'like-new',
    price: 200,
    mrp: 399,
    edition: '',
    description: 'Harriman House paperback, no marks. Useful for anyone in commerce or starting to earn.',
  },
];

const LOCATION = 'Bengaluru';

/**
 * Lists the starter catalogue under the house account, adding only the books that are not
 * listed yet (matched by ISBN), so it is safe to run on every start. Returns how many it added.
 */
export async function importCatalog() {
  let seller = await User.findOne({ email: CATALOG_SELLER.email });
  if (!seller) {
    // Nobody can sign in to this account: its password is random and never stored anywhere.
    seller = await User.create({
      ...CATALOG_SELLER,
      password: crypto.randomBytes(32).toString('hex'),
      acceptedTermsAt: new Date(),
    });
  }

  const listed = new Set(await Book.distinct('isbn', { seller: seller._id }));
  const missing = CATALOG_BOOKS.filter((b) => !listed.has(b.isbn));
  if (missing.length === 0) return 0;

  const thisYear = new Date().getFullYear();
  const now = Date.now();
  await Book.insertMany(
    missing.map((b, i) => ({
      ...b,
      location: LOCATION,
      purchaseYear: thisYear - (i % 4),
      images: [{ url: `/catalog/${b.isbn}.jpg`, publicId: `${b.isbn}.jpg`, provider: 'static' }],
      seller: seller._id,
      // Stagger listing times so "newest first" has a stable, sensible order.
      createdAt: new Date(now - i * 60 * 60 * 1000),
      updatedAt: new Date(now - i * 60 * 60 * 1000),
    })),
  );
  return missing.length;
}
