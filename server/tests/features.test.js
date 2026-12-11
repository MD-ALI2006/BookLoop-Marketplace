import './setup.js';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Book } from '../src/models/Book.js';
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

async function createListing(agent, fields = {}, images = 1) {
  let req = agent.post('/api/books').field({
    title: 'Data Structures',
    author: 'Lipschutz',
    category: 'Engineering',
    condition: 'good',
    price: '300',
    mrp: '600',
    purchaseYear: '2022',
    location: 'Campus',
    ...fields,
  });
  for (let i = 0; i < images; i += 1) {
    req = req.attach('images', PNG, { filename: `p${i}.png`, contentType: 'image/png' });
  }
  const res = await req;
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.book;
}

describe('Saved books, profiles, similar, photos, views', () => {
  const seller = request.agent(app);
  const buyer = request.agent(app);
  let sellerId;
  let book;
  let other;

  it('sets up two users and listings', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const s = await seller.post('/api/auth/register').send({ acceptTerms: true, name: 'Sam Seller', email: 's@t.dev', password: 'password1', phone: '9876500011' });
    sellerId = s.body.user._id;
    assert.deepEqual(s.body.user.saved, []);
    await buyer.post('/api/auth/register').send({ acceptTerms: true, name: 'Bea Buyer', email: 'b@t.dev', password: 'password1', phone: '9876500012' });
    book = await createListing(seller, {}, 2);
    other = await createListing(seller, { title: 'Discrete Maths', price: '320' });
    await createListing(seller, { title: 'A Novel', category: 'Fiction', price: '310' });
  });

  it('saves idempotently, lists and unsaves', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    await buyer.put(`/api/saved/${book._id}`).expect(200);
    const again = await buyer.put(`/api/saved/${book._id}`).expect(200);
    assert.equal(again.body.saved.length, 1);

    const me = await buyer.get('/api/auth/me');
    assert.deepEqual(me.body.user.saved, [book._id]);

    const list = await buyer.get('/api/saved').expect(200);
    assert.equal(list.body.items[0].title, 'Data Structures');
    assert.equal(list.body.items[0].views, undefined);

    const gone = await buyer.delete(`/api/saved/${book._id}`).expect(200);
    assert.deepEqual(gone.body.saved, []);

    await request(app).put(`/api/saved/${book._id}`).expect(401);
    await buyer.put(`/api/saved/${new mongoose.Types.ObjectId()}`).expect(404);
  });

  it('returns similar books in the same category only', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const res = await request(app).get(`/api/books/${book._id}/similar`).expect(200);
    assert.equal(res.body.items.length, 1);
    assert.equal(res.body.items[0]._id, other._id);
  });

  it('counts views from others but not the seller, and hides them from buyers', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const asBuyer = await buyer.get(`/api/books/${book._id}`).expect(200);
    assert.equal(asBuyer.body.book.views, undefined);
    await request(app).get(`/api/books/${book._id}`).expect(200);
    await seller.get(`/api/books/${book._id}`).expect(200);

    const mine = await seller.get('/api/books/mine');
    const found = mine.body.items.find((b) => b._id === book._id);
    assert.equal(found.views, 2);
  });

  it('shows a public seller profile without private fields', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const res = await request(app).get(`/api/users/${sellerId}`).expect(200);
    assert.equal(res.body.seller.name, 'Sam Seller');
    assert.equal(res.body.seller.email, undefined);
    assert.equal(res.body.seller.saved, undefined);
    assert.equal(res.body.stats.available, 3);
    await request(app).get('/api/users/not-an-id').expect(400);
  });

  it('clears the MRP with null and keeps it when omitted', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const kept = await seller.patch(`/api/books/${book._id}`).send({ price: 280 }).expect(200);
    assert.equal(kept.body.book.mrp, 600);
    const cleared = await seller.patch(`/api/books/${book._id}`).send({ mrp: null }).expect(200);
    assert.equal(cleared.body.book.mrp, undefined);
  });

  it('replaces photos: keeps chosen ones in order, adds new, deletes dropped files', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const [first, second] = book.images;

    await buyer.put(`/api/books/${book._id}/photos`).field('keep', JSON.stringify([first.publicId])).expect(403);
    await seller.put(`/api/books/${book._id}/photos`).field('keep', JSON.stringify(['someone-elses.png'])).expect(400);
    await seller.put(`/api/books/${book._id}/photos`).field('keep', '[]').expect(400);

    const res = await seller
      .put(`/api/books/${book._id}/photos`)
      .field('keep', JSON.stringify([second.publicId]))
      .attach('images', PNG, { filename: 'n.png', contentType: 'image/png' })
      .expect(200);
    assert.equal(res.body.book.images.length, 2);
    assert.equal(res.body.book.images[0].publicId, second.publicId);

    await request(app).get(first.url).expect(404); // dropped file removed from disk
    await request(app).get(res.body.book.images[1].url).expect(200);

    const tooMany = await seller
      .put(`/api/books/${book._id}/photos`)
      .field('keep', JSON.stringify(res.body.book.images.map((i) => i.publicId)))
      .attach('images', PNG, { filename: 'a.png', contentType: 'image/png' })
      .attach('images', PNG, { filename: 'b.png', contentType: 'image/png' })
      .attach('images', PNG, { filename: 'c.png', contentType: 'image/png' })
      .expect(400);
    assert.match(tooMany.body.error.fields.images, /up to 4/);
  });

  it('reorders photos with `order`, including a new photo as the cover', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const current = (await request(app).get(`/api/books/${book._id}`).expect(200)).body.book.images;
    const ids = current.map((i) => i.publicId);

    // Every kept and new photo must appear exactly once; nothing is uploaded otherwise.
    await seller
      .put(`/api/books/${book._id}/photos`)
      .field('keep', JSON.stringify(ids))
      .field('order', JSON.stringify(ids))
      .attach('images', PNG, { filename: 'x.png', contentType: 'image/png' })
      .expect(400);
    await seller
      .put(`/api/books/${book._id}/photos`)
      .field('keep', JSON.stringify(ids))
      .field('order', JSON.stringify([ids[0], ids[0]]))
      .expect(400);
    const after400 = (await request(app).get(`/api/books/${book._id}`).expect(200)).body.book.images;
    assert.deepEqual(after400.map((i) => i.publicId), ids);

    const res = await seller
      .put(`/api/books/${book._id}/photos`)
      .field('keep', JSON.stringify(ids))
      .field('order', JSON.stringify(['new:0', ids[1], ids[0]]))
      .attach('images', PNG, { filename: 'cover.png', contentType: 'image/png' })
      .expect(200);
    const order = res.body.book.images.map((i) => i.publicId);
    assert.equal(order.length, 3);
    assert.ok(!ids.includes(order[0]), 'the new photo is the cover');
    assert.deepEqual(order.slice(1), [ids[1], ids[0]]);
  });

  it('rejects an offer above the asking price', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    const target = (await request(app).get(`/api/books/${other._id}`).expect(200)).body.book;
    const res = await buyer
      .post('/api/requests')
      .send({ bookId: other._id, offerPrice: target.price + 1 })
      .expect(400);
    assert.match(res.body.error.fields.offerPrice, /more than the asking price/);
  });

  it('reports pending requests for the header badge', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    await buyer.post('/api/requests').send({ bookId: other._id }).expect(201);
    const res = await seller.get('/api/requests/summary').expect(200);
    assert.equal(res.body.pendingIncoming, 1);
  });

  it('removes deleted books from everyone’s saved list', async (t) => {
    if (!dbAvailable) return t.skip('no database');
    await buyer.put(`/api/saved/${other._id}`).expect(200);
    await seller.delete(`/api/books/${other._id}`).expect(204);
    const me = await buyer.get('/api/auth/me');
    assert.deepEqual(me.body.user.saved, []);
  });
});
