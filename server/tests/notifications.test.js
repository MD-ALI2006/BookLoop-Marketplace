import './setup.js';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Book } from '../src/models/Book.js';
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
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

const person = (name, email, phone) => ({ name, email, phone, password: 'password1', acceptTerms: true });

async function createListing(agent, title) {
  const res = await agent
    .post('/api/books')
    .field({ title, author: 'An Author', category: 'Computer Science', condition: 'good', price: '250', purchaseYear: '2024', location: 'Campus' })
    .attach('images', PNG, { filename: 'p.png', contentType: 'image/png' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.book;
}

describe('Terms of Service at sign-up', () => {
  it('rejects sign-up without agreeing to the terms', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const { acceptTerms: _omit, ...noTerms } = person('No Terms', 'noterms@t.dev', '9845011111');
    const missing = await request(app).post('/api/auth/register').send(noTerms);
    assert.equal(missing.status, 400);
    assert.match(missing.body.error.fields.acceptTerms, /Terms of Service and Privacy Policy/);

    const unticked = await request(app).post('/api/auth/register').send({ ...noTerms, acceptTerms: false });
    assert.equal(unticked.status, 400);
    assert.equal(await User.countDocuments({ email: 'noterms@t.dev' }), 0);
  });

  it('records when the terms were accepted', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const before = Date.now();
    const res = await request(app).post('/api/auth/register').send(person('Has Terms', 'terms@t.dev', '9845022222'));
    assert.equal(res.status, 201);
    const stored = await User.findOne({ email: 'terms@t.dev' }).lean();
    assert.ok(stored.acceptedTermsAt instanceof Date);
    assert.ok(stored.acceptedTermsAt.getTime() >= before - 1000);
    assert.equal(stored.acceptTerms, undefined); // the flag itself isn't stored
  });
});

describe('Notifications', () => {
  const seller = request.agent(app);
  const buyer = request.agent(app);
  const other = request.agent(app);
  let book;
  let second;

  const inbox = async (agent) => (await agent.get('/api/notifications').expect(200)).body;

  it('requires sign-in', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    await request(app).get('/api/notifications').expect(401);
  });

  it('sets up a seller, two buyers and listings', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    await seller.post('/api/auth/register').send(person('Neha Seller', 'neha@t.dev', '9740033333')).expect(201);
    await buyer.post('/api/auth/register').send(person('Arjun Buyer', 'arjun@t.dev', '9740044444')).expect(201);
    await other.post('/api/auth/register').send(person('Meera Other', 'meera@t.dev', '9740055555')).expect(201);
    book = await createListing(seller, 'Compilers');
    second = await createListing(seller, 'Graph Theory');
    assert.deepEqual(await inbox(seller), { items: [], unread: 0 });
  });

  it('tells the seller about a new request, without contact details', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    await buyer.post('/api/requests').send({ bookId: book._id }).expect(201);
    await other.post('/api/requests').send({ bookId: book._id }).expect(201);
    const { items, unread } = await inbox(seller);
    assert.equal(unread, 2);
    assert.equal(items[0].type, 'request_received');
    assert.equal(items[0].message, 'Meera wants to buy “Compilers”.');
    assert.equal(items[0].link, '/dashboard?tab=received');
    assert.equal(items[0].read, false);
    assert.equal(items[0].user, undefined);
    assert.doesNotMatch(JSON.stringify(items), /@t\.dev|97400/);
  });

  it('on accept: tells the buyer, and tells the other buyer it went elsewhere', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const incoming = await seller.get('/api/requests/incoming');
    const arjuns = incoming.body.items.find((r) => r.buyer.name === 'Arjun Buyer');
    await seller.patch(`/api/requests/${arjuns._id}`).send({ status: 'accepted' }).expect(200);

    const b = await inbox(buyer);
    assert.equal(b.items[0].type, 'request_accepted');
    assert.match(b.items[0].message, /Neha accepted your request for “Compilers”/);
    const o = await inbox(other);
    assert.equal(o.items[0].type, 'request_declined');
    assert.equal(o.items[0].message, '“Compilers” went to another buyer.');
  });

  it('on sale: tells the buyer it is in their purchases', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    await seller.patch(`/api/books/${book._id}`).send({ status: 'sold' }).expect(200);
    const b = await inbox(buyer);
    assert.equal(b.items[0].type, 'purchase_completed');
    assert.equal(b.items[0].link, '/dashboard?tab=purchases');
  });

  it('on decline and cancel: tells the other side', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const r1 = await buyer.post('/api/requests').send({ bookId: second._id }).expect(201);
    await seller.patch(`/api/requests/${r1.body.request._id}`).send({ status: 'declined' }).expect(200);
    assert.equal((await inbox(buyer)).items[0].message, 'Neha declined your request for “Graph Theory”.');

    const r2 = await other.post('/api/requests').send({ bookId: second._id }).expect(201);
    await other.patch(`/api/requests/${r2.body.request._id}`).send({ status: 'cancelled' }).expect(200);
    assert.equal((await inbox(seller)).items[0].message, 'Meera cancelled their request for “Graph Theory”.');
  });

  it('on checkout and on listing removal', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    await other.put(`/api/cart/${second._id}`).expect(200);
    await other.post('/api/cart/checkout').send({}).expect(201);
    assert.equal((await inbox(seller)).items[0].message, 'Meera wants to buy “Graph Theory”.');

    await seller.delete(`/api/books/${second._id}`).expect(204);
    const o = await inbox(other);
    assert.equal(o.items[0].type, 'request_cancelled');
    assert.match(o.items[0].message, /The seller removed “Graph Theory”/);
  });

  it('marks one or all as read, and only your own', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const { items, unread } = await inbox(seller);
    assert.ok(unread >= 3);

    await buyer.patch(`/api/notifications/${items[0]._id}/read`).expect(404); // not theirs
    await seller.patch('/api/notifications/not-an-id/read').expect(400);

    const one = await seller.patch(`/api/notifications/${items[0]._id}/read`).expect(200);
    assert.equal(one.body.notification.read, true);
    assert.equal(one.body.unread, unread - 1);

    await seller.patch('/api/notifications/read-all').expect(200);
    assert.equal((await inbox(seller)).unread, 0);
    assert.ok((await inbox(buyer)).unread > 0); // other people's are untouched
  });
});
