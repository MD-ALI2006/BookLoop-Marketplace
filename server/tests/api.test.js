import './setup.js';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { deleteImages } from '../src/services/image.service.js';
import { Book } from '../src/models/Book.js';
import { BuyRequest } from '../src/models/BuyRequest.js';

const app = createApp();

// Smallest valid PNG (1×1 transparent pixel).
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

let dbAvailable = true;

before(async () => {
  try {
    await connectDB();
    await mongoose.connection.dropDatabase();
    await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  } catch {
    dbAvailable = false;
    console.warn('MongoDB not reachable – skipping database tests.');
  }
});

after(async () => {
  if (dbAvailable) {
    const books = await Book.find().lean();
    await deleteImages(books.flatMap((b) => b.images));
    // Purchase covers outlive their listing on purpose, so they are cleaned up separately.
    const sales = await BuyRequest.find({ 'purchase.image': { $exists: true } }).lean();
    await deleteImages(sales.map((s) => s.purchase.image));
    await mongoose.connection.dropDatabase();
    await disconnectDB();
  }
});

describe('API basics (no database needed)', () => {
  it('returns JSON 404 for unknown API routes', async () => {
    const res = await request(app).get('/api/nope');
    assert.equal(res.status, 404);
    assert.match(res.body.error.message, /No route/);
  });

  it('rejects invalid registration with field errors', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ acceptTerms: true, name: 'A', email: 'not-an-email', password: 'short' });
    assert.equal(res.status, 400);
    assert.ok(res.body.error.fields.name);
    assert.ok(res.body.error.fields.email);
    assert.ok(res.body.error.fields.password);
  });

  it('requires authentication to create a listing', async () => {
    const res = await request(app).post('/api/books').send({});
    assert.equal(res.status, 401);
  });

  it('rejects malformed ids with 400', async () => {
    const res = await request(app).get('/api/books/not-an-id');
    assert.equal(res.status, 400);
  });

  it('rejects malformed JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.message, 'Malformed JSON body');
  });

  it('sets security headers', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-powered-by'], undefined);
  });
});

describe('Marketplace flow (MongoDB)', () => {
  const seller = request.agent(app);
  const buyer = request.agent(app);
  let bookId;
  let requestId;

  it('registers a seller and a buyer with httpOnly cookies', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const res = await seller
      .post('/api/auth/register')
      .send({ acceptTerms: true, name: 'Seller One', email: 'seller@test.dev', password: 'password1', phone: '9876500001', college: 'AIT' });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.password, undefined);
    assert.match(res.headers['set-cookie'][0], /HttpOnly/);

    const res2 = await buyer
      .post('/api/auth/register')
      .send({ acceptTerms: true, name: 'Buyer One', email: 'buyer@test.dev', password: 'password1', phone: '9876500002' });
    assert.equal(res2.status, 201);
  });

  it('rejects a duplicate email with 409', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const res = await request(app)
      .post('/api/auth/register')
      .send({ acceptTerms: true, name: 'Copy', email: 'SELLER@test.dev', password: 'password1', phone: '9876500003' });
    assert.equal(res.status, 409);
  });

  it('does not reveal whether an email exists on failed login', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const a = await request(app).post('/api/auth/login').send({ email: 'seller@test.dev', password: 'wrongpass1' });
    const b = await request(app).post('/api/auth/login').send({ email: 'ghost@test.dev', password: 'wrongpass1' });
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.equal(a.body.error.message, b.body.error.message);
  });

  it('blocks NoSQL operator injection in login', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: { $gt: '' }, password: { $gt: '' } });
    assert.equal(res.status, 400);
  });

  it('rejects a file that claims to be an image but is not', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const res = await seller
      .post('/api/books')
      .field({ title: 'Fake', author: 'Nobody', category: 'Other', condition: 'good', price: '10', purchaseYear: '2022', location: 'Campus' })
      .attach('images', Buffer.from('<script>alert(1)</script>'), { filename: 'x.png', contentType: 'image/png' });
    assert.equal(res.status, 400);
    assert.match(res.body.error.message, /not a valid image/);
  });

  it('creates a listing with an image', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const res = await seller
      .post('/api/books')
      .field({
        title: 'Operating System Concepts',
        author: 'Silberschatz',
        category: 'Engineering',
        condition: 'good',
        price: '450',
        purchaseYear: '2023',
        location: 'Yelahanka',
      })
      .attach('images', PNG, { filename: 'cover.png', contentType: 'image/png' });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.book.images.length, 1);
    assert.match(res.body.book.images[0].url, /^\/uploads\/.+\.png$/);
    bookId = res.body.book._id;

    const img = await request(app).get(res.body.book.images[0].url);
    assert.equal(img.status, 200);
  });

  it('finds the listing by search, case-insensitively and regex-safely', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const res = await request(app).get('/api/books').query({ q: 'operating', category: 'Engineering' });
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 1);

    const weird = await request(app).get('/api/books').query({ q: '(.*+[' });
    assert.equal(weird.status, 200);
    assert.equal(weird.body.total, 0);
  });

  it('stops sellers requesting their own book', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const res = await seller.post('/api/requests').send({ bookId });
    assert.equal(res.status, 400);
  });

  it('lets a buyer request a book once', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const res = await buyer.post('/api/requests').send({ bookId, message: 'Can I pick it up Friday?', offerPrice: 400 });
    assert.equal(res.status, 201);
    requestId = res.body.request._id;

    const dup = await buyer.post('/api/requests').send({ bookId });
    assert.equal(dup.status, 409);
  });

  it('hides contact details until accepted, then reveals them', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const before = await seller.get('/api/requests/incoming');
    assert.equal(before.body.items[0].buyer.email, undefined);

    const forbidden = await buyer.patch(`/api/requests/${requestId}`).send({ status: 'accepted' });
    assert.equal(forbidden.status, 403);

    const accept = await seller.patch(`/api/requests/${requestId}`).send({ status: 'accepted' });
    assert.equal(accept.status, 200);

    const afterIn = await seller.get('/api/requests/incoming');
    assert.equal(afterIn.body.items[0].buyer.email, 'buyer@test.dev');
    const afterOut = await buyer.get('/api/requests/outgoing');
    assert.equal(afterOut.body.items[0].seller.email, 'seller@test.dev');

    const book = await request(app).get(`/api/books/${bookId}`);
    assert.equal(book.body.book.status, 'reserved');
  });

  it('only lets the owner edit or delete a listing', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const nope = await buyer.patch(`/api/books/${bookId}`).send({ price: 1 });
    assert.equal(nope.status, 403);

    const ok = await seller.patch(`/api/books/${bookId}`).send({ status: 'sold' });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.book.status, 'sold');

    const del = await seller.delete(`/api/books/${bookId}`);
    assert.equal(del.status, 204);
  });

  it('signs out by clearing the cookie', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    await seller.post('/api/auth/logout').expect(204);
    const me = await seller.get('/api/auth/me');
    assert.equal(me.body.user, null);
  });
});
