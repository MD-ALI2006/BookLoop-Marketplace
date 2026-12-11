/**
 * Client-side validation mirrors the server's zod schemas for instant feedback.
 * The server remains the source of truth – its field errors are shown the same way.
 */
import { MIN_BOOK_YEAR } from './constants.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Same normalisation as the server: "+91 98765 43210" → "9876543210". */
export function normalizePhone(value) {
  return value.replace(/[\s().-]/g, '').replace(/^(?:\+?91|0)(?=\d{10}$)/, '');
}

export function phoneError(value) {
  if (!value.trim()) return 'Enter your mobile number';
  if (!/^[6-9]\d{9}$/.test(normalizePhone(value))) return 'Enter a valid 10-digit mobile number';
  return undefined;
}

export function validateLogin({ email, password }) {
  const errors = {};
  if (!EMAIL.test(email.trim())) errors.email = 'Enter a valid email address';
  if (!password) errors.password = 'Enter your password';
  return errors;
}

export function validateRegister({ name, email, password, phone, acceptTerms }) {
  const errors = {};
  if (!acceptTerms) errors.acceptTerms = 'You must agree to the Terms of Service and Privacy Policy';
  const phoneProblem = phoneError(phone);
  if (phoneProblem) errors.phone = phoneProblem;
  if (name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
  if (!EMAIL.test(email.trim())) errors.email = 'Enter a valid email address';
  if (password.length < 8) errors.password = 'Password must be at least 8 characters';
  else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password))
    errors.password = 'Password must contain a letter and a number';
  return errors;
}

export function validateBook(values, imageCount, minPhotos = 1) {
  const errors = {};
  if (imageCount < minPhotos) errors.images = 'Add at least one photo of the book';
  if (values.title.trim().length < 2) errors.title = 'Title must be at least 2 characters';
  if (values.author.trim().length < 2) errors.author = 'Author must be at least 2 characters';
  if (!values.category) errors.category = 'Choose a category';
  if (!values.condition) errors.condition = 'Choose a condition';

  const price = Number(values.price);
  if (values.price === '' || !Number.isInteger(price) || price < 0)
    errors.price = 'Enter a price in whole rupees';
  else if (price > 100000) errors.price = 'Price must be at most ₹1,00,000';

  const year = Number(values.purchaseYear);
  if (values.purchaseYear === '') errors.purchaseYear = 'Enter the year you got the book';
  else if (!Number.isInteger(year) || values.purchaseYear.length !== 4) errors.purchaseYear = 'Enter a year, e.g. 2023';
  else if (year < MIN_BOOK_YEAR) errors.purchaseYear = `Enter a year from ${MIN_BOOK_YEAR} onwards`;
  else if (year > new Date().getFullYear()) errors.purchaseYear = 'The year can’t be in the future';

  if (values.mrp !== '') {
    const mrp = Number(values.mrp);
    if (!Number.isInteger(mrp) || mrp < 0) errors.mrp = 'Enter the MRP in whole rupees';
  }

  const isbn = values.isbn.replace(/[-\s]/g, '');
  if (isbn && !/^(\d{9}[\dXx]|\d{13})$/.test(isbn)) errors.isbn = 'ISBN must be 10 or 13 digits';
  if (values.location.trim().length < 2) errors.location = 'Add a pickup location';
  return errors;
}
