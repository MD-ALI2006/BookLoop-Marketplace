import './setup.js';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Book } from '../src/models/Book.js';
import { BuyRequest } from '../src/models/BuyRequest.js';
import { User } from '../src/models/User.js';
import { deleteImages } from '../src/services/image.service.js';

const app = createApp();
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
  }
});

after(async () => {
  if (!dbAvailable) return;
  const books = await Book.find().lean();
  await deleteImages(books.flatMap((b) => b.images));
  // Purchase covers outlive their listing on purpose, so they are cleaned up separately.
  const sales = await BuyRequest.find({ 'purchase.image': { $exists: true } }).lean();
  await deleteImages(sales.map((s) => s.purchase.image));
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

async function createListing(agent, fields = {}) {
  const res = await agent
    .post('/api/books')
    .field({
      title: 'Clean Code',
      author: 'Robert C. Martin',
      category: 'Computer Science',
      condition: 'good',
      price: '400',
      purchaseYear: '2023',
      location: 'Campus',
      ...fields,
    })
    .attach('images', PNG, { filename: 'p.png', contentType: 'image/png' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.book;
}

describe('Registration, phone numbers and book age', () => {
  it('requires a valid mobile number and stores it normalised', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const missing = await request(app)
      .post('/api/auth/register')
      .send({ acceptTerms: true, name: 'No Phone', email: 'nophone@t.dev', password: 'password1' });
    assert.equal(missing.status, 400);
    assert.ok(missing.body.error.fields.phone);

    const bad = await request(app)
      .post('/api/auth/register')
      .send({ acceptTerms: true, name: 'Bad Phone', email: 'badphone@t.dev', password: 'password1', phone: '12345' });
    assert.equal(bad.status, 400);

    const ok = await request(app)
      .post('/api/auth/register')
      .send({ acceptTerms: true, name: 'Good Phone', email: 'goodphone@t.dev', password: 'password1', phone: '+91 98450 12345' });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.user.phone, '9845012345');

    // Really written to MongoDB, with the password hashed.
    const stored = await User.findOne({ email: 'goodphone@t.dev' }).select('+password').lean();
    assert.equal(stored.name, 'Good Phone');
    assert.equal(stored.phone, '9845012345');
    assert.match(stored.password, /^\$2[aby]\$12\$/);
  });

  it('returns 409, not 500, when the same email signs up twice at once', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const body = { acceptTerms: true, name: 'Twin', email: 'twin@t.dev', password: 'password1', phone: '9845000000' };
    const results = await Promise.all([1, 2, 3].map(() => request(app).post('/api/auth/register').send(body)));
    const codes = results.map((r) => r.status).sort();
    assert.deepEqual(codes, [201, 409, 409]);
    assert.equal(await User.countDocuments({ email: 'twin@t.dev' }), 1);
  });

  it('lets a user add or change their phone, but not their email', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email: 'goodphone@t.dev', password: 'password1' }).expect(200);
    const res = await agent.patch('/api/auth/me').send({ phone: '09611034567', college: 'AIT' });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.phone, '9611034567');
    assert.equal(res.body.user.college, 'AIT');
    await agent.patch('/api/auth/me').send({ email: 'new@t.dev' }).expect(400);
    await agent.patch('/api/auth/me').send({ phone: 'abc' }).expect(400);
    await request(app).patch('/api/auth/me').send({ phone: '9611034567' }).expect(401);
  });

  it('accepts Computer Science and requires a sensible year on new listings', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email: 'goodphone@t.dev', password: 'password1' }).expect(200);
    const book = await createListing(agent);
    assert.equal(book.category, 'Computer Science');
    assert.equal(book.purchaseYear, 2023);

    const noYear = await agent
      .post('/api/books')
      .field({ title: 'X Book', author: 'Someone', category: 'Other', condition: 'good', price: '10', location: 'Campus' })
      .attach('images', PNG, { filename: 'p.png', contentType: 'image/png' });
    assert.equal(noYear.status, 400);
    assert.ok(noYear.body.error.fields.purchaseYear);

    const future = await agent.patch(`/api/books/${book._id}`).send({ purchaseYear: new Date().getFullYear() + 1 });
    assert.equal(future.status, 400);
    const changed = await agent.patch(`/api/books/${book._id}`).send({ purchaseYear: 2020 });
    assert.equal(changed.body.book.purchaseYear, 2020);

    const filtered = await request(app).get('/api/books').query({ category: 'Computer Science' });
    assert.equal(filtered.body.total, 1);
  });
});

describe('Contact details, purchases and the cart', () => {
  const seller = request.agent(app);
  const buyer = request.agent(app);
  let books;

  it('sets up a seller with three books and a buyer', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    await seller
      .post('/api/auth/register')
      .send({ acceptTerms: true, name: 'Sid Seller', email: 'sid@t.dev', password: 'password1', phone: '9740011111' })
      .expect(201);
    await buyer
      .post('/api/auth/register')
      .send({ acceptTerms: true, name: 'Bina Buyer', email: 'bina@t.dev', password: 'password1', phone: '9740022222' })
      .expect(201);
    books = [
      await createListing(seller, { title: 'Book One', price: '100' }),
      await createListing(seller, { title: 'Book Two', price: '200' }),
      await createListing(seller, { title: 'Book Three', price: '300' }),
    ];
  });

  it('shows email and phone to both sides only after the request is accepted', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const created = await buyer.post('/api/requests').send({ bookId: books[0]._id, offerPrice: 90 }).expect(201);

    let incoming = await seller.get('/api/requests/incoming');
    assert.equal(incoming.body.items[0].buyer.phone, undefined);
    assert.equal(incoming.body.items[0].buyer.email, undefined);

    await seller.patch(`/api/requests/${created.body.request._id}`).send({ status: 'accepted' }).expect(200);

    incoming = await seller.get('/api/requests/incoming');
    assert.equal(incoming.body.items[0].buyer.phone, '9740022222');
    assert.equal(incoming.body.items[0].buyer.email, 'bina@t.dev');
    const outgoing = await buyer.get('/api/requests/outgoing');
    assert.equal(outgoing.body.items[0].seller.phone, '9740011111');
    assert.equal(outgoing.body.items[0].seller.email, 'sid@t.dev');

    // Never on public endpoints.
    const detail = await request(app).get(`/api/books/${books[0]._id}`);
    assert.equal(detail.body.book.seller.phone, undefined);
    const profile = await request(app).get(`/api/users/${detail.body.book.seller._id}`);
    assert.equal(profile.body.seller.phone, undefined);
    assert.equal(profile.body.seller.cart, undefined);
  });

  it('adds the sale to the buyer’s purchases when the seller marks the book sold', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    let purchases = await buyer.get('/api/requests/purchases');
    assert.equal(purchases.body.items.length, 0);

    await seller.patch(`/api/books/${books[0]._id}`).send({ status: 'sold' }).expect(200);

    purchases = await buyer.get('/api/requests/purchases');
    assert.equal(purchases.body.items.length, 1);
    const [p] = purchases.body.items;
    assert.equal(p.status, 'completed');
    assert.equal(p.purchase.title, 'Book One');
    assert.equal(p.purchase.price, 90); // the accepted offer, not the asking price
    assert.equal(p.purchase.purchaseYear, 2023);
    assert.ok(p.purchase.image.url);
    assert.ok(p.purchase.completedAt);
    assert.equal(p.seller.phone, '9740011111');

    // The seller can't see someone else's purchases through this endpoint.
    const sellerPurchases = await seller.get('/api/requests/purchases');
    assert.equal(sellerPurchases.body.items.length, 0);
  });

  it('undoes the purchase if the seller moves the book out of sold', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    await seller.patch(`/api/books/${books[0]._id}`).send({ status: 'reserved' }).expect(200);
    assert.equal((await buyer.get('/api/requests/purchases')).body.items.length, 0);
    const outgoing = await buyer.get('/api/requests/outgoing');
    assert.equal(outgoing.body.items[0].status, 'accepted');

    await seller.patch(`/api/books/${books[0]._id}`).send({ status: 'sold' }).expect(200);
    assert.equal((await buyer.get('/api/requests/purchases')).body.items.length, 1);
  });

  it('keeps the purchase details after the seller deletes the listing', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    await seller.delete(`/api/books/${books[0]._id}`).expect(204);
    const purchases = await buyer.get('/api/requests/purchases');
    assert.equal(purchases.body.items.length, 1);
    assert.equal(purchases.body.items[0].book, null);
    assert.equal(purchases.body.items[0].purchase.title, 'Book One');
    // The cover in the purchase history must still load after the listing's photos are deleted.
    const cover = purchases.body.items[0].purchase.image;
    if (cover?.provider === 'local') await request(app).get(cover.url).expect(200);
  });

  it('adds to the cart idempotently and refuses own or unavailable books', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    await request(app).put(`/api/cart/${books[1]._id}`).expect(401);
    await buyer.put(`/api/cart/${books[1]._id}`).expect(200);
    const again = await buyer.put(`/api/cart/${books[1]._id}`).expect(200);
    assert.equal(again.body.cart.length, 1);
    await buyer.put(`/api/cart/${books[2]._id}`).expect(200);

    await seller.put(`/api/cart/${books[1]._id}`).expect(400); // own book
    await buyer.put(`/api/cart/${new mongoose.Types.ObjectId()}`).expect(404);

    const me = await buyer.get('/api/auth/me');
    assert.deepEqual(me.body.user.cart, [books[1]._id, books[2]._id]);
    const cart = await buyer.get('/api/cart');
    assert.deepEqual(
      cart.body.items.map((b) => b.title),
      ['Book Two', 'Book Three'],
    );
    assert.equal(cart.body.items[0].seller.name, 'Sid Seller');
    assert.equal(cart.body.items[0].views, undefined);
  });

  it('checks out the whole cart: one request per book, skipping ones taken in the meantime', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    // Book Three gets reserved for someone else after it went into the cart.
    await Book.updateOne({ _id: books[2]._id }, { status: 'reserved' });

    const res = await buyer.post('/api/cart/checkout').send({ message: 'Pickup on Monday?' });
    assert.equal(res.status, 201);
    assert.deepEqual(res.body.placed.map((p) => p.title), ['Book Two']);
    assert.deepEqual(res.body.skipped.map((s) => s.title), ['Book Three']);
    assert.match(res.body.skipped[0].reason, /got it first/);
    assert.deepEqual(res.body.cart, []);

    const incoming = await seller.get('/api/requests/incoming');
    const placed = incoming.body.items.find((r) => r.book.title === 'Book Two');
    assert.equal(placed.status, 'pending');
    assert.equal(placed.message, 'Pickup on Monday?');

    await buyer.post('/api/cart/checkout').send({}).expect(400); // empty cart
  });

  it('skips books already requested and removes directly requested books from the cart', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    await Book.updateOne({ _id: books[2]._id }, { status: 'available' });

    // Book Two already has a pending request from this buyer.
    await buyer.put(`/api/cart/${books[1]._id}`).expect(200);
    const res = await buyer.post('/api/cart/checkout').send({});
    assert.equal(res.status, 200);
    assert.equal(res.body.placed.length, 0);
    assert.match(res.body.skipped[0].reason, /already have an open request/);

    await buyer.put(`/api/cart/${books[2]._id}`).expect(200);
    await buyer.post('/api/requests').send({ bookId: books[2]._id }).expect(201);
    const me = await buyer.get('/api/auth/me');
    assert.deepEqual(me.body.user.cart, []);
  });

  it('removes a deleted listing from carts', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const extra = await createListing(seller, { title: 'Book Four' });
    await buyer.put(`/api/cart/${extra._id}`).expect(200);
    await buyer.delete(`/api/cart/${extra._id}`).expect(200);
    await buyer.put(`/api/cart/${extra._id}`).expect(200);
    await seller.delete(`/api/books/${extra._id}`).expect(204);
    const me = await buyer.get('/api/auth/me');
    assert.deepEqual(me.body.user.cart, []);
  });
});
