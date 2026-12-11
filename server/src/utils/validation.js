import mongoose from 'mongoose';
import { z } from 'zod';
import { BOOK_STATUS, CATEGORIES, CONDITIONS, MIN_BOOK_YEAR } from '../config/constants.js';

/** Request schemas. Every route validates its input with one of these before touching the DB. */

export const objectId = z
  .string()
  .refine((v) => mongoose.isValidObjectId(v), { message: 'Invalid id' });

export const idParams = z.object({ id: objectId });

const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

/**
 * Indian mobile number. Accepts common ways people type it ("+91 98765 43210", "098765-43210",
 * "9876543210") and stores the bare 10 digits.
 */
export const phone = z
  .string({ required_error: 'Enter your mobile number', invalid_type_error: 'Enter your mobile number' })
  .trim()
  .transform((v) => v.replace(/[\s().-]/g, '').replace(/^(?:\+?91|0)(?=\d{10}$)/, ''))
  .refine((v) => /^[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit mobile number');

const name = z.string().trim().min(2, 'Name must be at least 2 characters').max(60);
const college = z.string().trim().max(100);

export const registerSchema = z.object({
  name,
  email,
  password,
  phone,
  college: college.optional().default(''),
  // Must be ticked on the sign-up form. Form posts may send the string "true".
  acceptTerms: z.preprocess(
    (v) => (v === 'true' ? true : v),
    z.literal(true, { errorMap: () => ({ message: 'You must agree to the Terms of Service and Privacy Policy' }) }),
  ),
});

/** Changes to the signed-in user's own account. Email and password are not changed here. */
export const updateMeSchema = z
  .object({ name, phone, college })
  .partial()
  .strict()
  .refine((d) => Object.keys(d).length > 0, 'Nothing to update');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password').max(128),
});

// Multipart form fields arrive as strings, so numbers are coerced.
const price = z.coerce
  .number({ invalid_type_error: 'Price must be a number' })
  .int('Price must be a whole number of rupees')
  .min(0, 'Price cannot be negative')
  .max(100000, 'Price must be at most ₹1,00,000');

// Year the seller got the book. Multipart fields arrive as strings, so it is converted here;
// an empty value counts as missing.
const purchaseYear = z.preprocess(
  (v) => (v === '' || v == null ? undefined : Number(v)),
  z
    .number({
      required_error: 'Enter the year you got the book',
      invalid_type_error: 'Enter a year, e.g. 2023',
    })
    .int('Enter a year, e.g. 2023')
    .min(MIN_BOOK_YEAR, `Enter a year from ${MIN_BOOK_YEAR} onwards`)
    .refine((y) => y <= new Date().getFullYear(), 'The year can’t be in the future'),
);

const bookFields = {
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(150),
  author: z.string().trim().min(2, 'Author must be at least 2 characters').max(100),
  isbn: z
    .string()
    .trim()
    .transform((v) => v.replace(/[-\s]/g, ''))
    .refine((v) => v === '' || /^(\d{9}[\dXx]|\d{13})$/.test(v), 'ISBN must be 10 or 13 digits')
    .optional()
    .default(''),
  category: z.enum(CATEGORIES, { errorMap: () => ({ message: 'Choose a category' }) }),
  condition: z.enum(CONDITIONS, { errorMap: () => ({ message: 'Choose a condition' }) }),
  price,
  mrp: z.preprocess((v) => (v === '' || v == null ? undefined : v), price.optional()),
  edition: z.string().trim().max(40).optional().default(''),
  purchaseYear,
  location: z.string().trim().min(2, 'Add a pickup location').max(80),
  description: z.string().trim().max(1000).optional().default(''),
};

export const createBookSchema = z.object(bookFields);

export const updateBookSchema = z
  .object({
    ...Object.fromEntries(Object.entries(bookFields).map(([k, v]) => [k, v.optional()])),
    // null (or an empty string) clears the MRP; omitting the key leaves it unchanged.
    mrp: z.preprocess((v) => (v === '' ? null : v), price.nullable().optional()),
    status: z.enum(BOOK_STATUS).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, 'Nothing to update');

/**
 * Replacing a listing's photos (multipart): `keep` is a JSON array of existing image
 * publicIds in the order they should appear; new files arrive as `images` and go after them.
 * The optional `order` sets the final order of every photo instead: each entry is a kept
 * publicId or `new:<i>` for the i-th uploaded file, so a new photo can become the cover.
 */
const jsonIdArray = (name) =>
  z
    .string()
    .max(2000)
    .transform((raw, ctx) => {
      try {
        return JSON.parse(raw);
      } catch {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${name} must be a JSON array` });
        return z.NEVER;
      }
    })
    .pipe(z.array(z.string().min(1).max(200)).max(4));

export const replacePhotosSchema = z.object({
  keep: z.string().max(2000).default('[]').pipe(jsonIdArray('keep')),
  order: jsonIdArray('order').optional(),
});

export const listBooksQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.enum(CATEGORIES).optional(),
  condition: z.enum(CONDITIONS).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  sort: z.enum(['newest', 'price-asc', 'price-desc']).default('newest'),
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

export const createRequestSchema = z.object({
  bookId: objectId,
  message: z.string().trim().max(500).optional().default(''),
  offerPrice: z.preprocess((v) => (v === '' || v == null ? undefined : v), price.optional()),
});

export const updateRequestSchema = z.object({
  status: z.enum(['accepted', 'declined', 'cancelled']),
});

export const checkoutSchema = z.object({
  message: z.string().trim().max(500).optional().default(''),
});
