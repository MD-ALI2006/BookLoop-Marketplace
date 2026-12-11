import './setup.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Book } from '../src/models/Book.js';
import { CATALOG_BOOKS, CATALOG_SELLER, importCatalog } from '../src/services/catalog.service.js';
import { CATALOG_DIR, deleteImages } from '../src/services/image.service.js';

const app = createApp();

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
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

describe('Starter catalogue', () => {
  it('has a valid ISBN-13 and a JPEG cover for every book', () => {
    assert.equal(CATALOG_BOOKS.length, 10);
    assert.equal(new Set(CATALOG_BOOKS.map((b) => b.isbn)).size, 10);
    for (const b of CATALOG_BOOKS) {
      const digits = [...b.isbn].map(Number);
      const sum = digits.slice(0, 12).reduce((s, d, i) => s + d * (i % 2 ? 3 : 1), 0);
      assert.equal((10 - (sum % 10)) % 10, digits[12], `bad check digit in ${b.isbn}`);
      const file = fs.readFileSync(path.join(CATALOG_DIR, `${b.isbn}.jpg`));
      assert.deepEqual([...file.subarray(0, 3)], [0xff, 0xd8, 0xff], `${b.isbn}.jpg is not a JPEG`);
    }
  });

  it('lists the books once, serves the covers, and is safe to run again', async (t) => {
    if (!dbAvailable) return t.skip('MongoDB not available');
    assert.equal(await importCatalog(), 10);
    assert.equal(await importCatalog(), 0);

    const res = await request(app).get('/api/books?limit=20');
    assert.equal(res.status, 200);
    assert.equal(res.body.items.length, 10);
    const clean = res.body.items.find((b) => b.isbn === '9780132350884');
    assert.equal(clean.author, 'Robert C. Martin');
    assert.equal(clean.seller.name, CATALOG_SELLER.name);
    assert.equal(clean.images[0].url, '/catalog/9780132350884.jpg');

    const img = await request(app).get(clean.images[0].url);
    assert.equal(img.status, 200);
    assert.match(img.headers['content-type'], /image\/jpeg/);
    assert.equal((await request(app).get('/catalog/nope.jpg')).status, 404);

    // A listing that goes away is filled back in, but the shared cover file is never deleted.
    const book = await Book.findOne({ isbn: '9780132350884' });
    await deleteImages(book.images);
    await book.deleteOne();
    assert.ok(fs.existsSync(path.join(CATALOG_DIR, '9780132350884.jpg')));
    assert.equal(await importCatalog(), 1);
  });
});
