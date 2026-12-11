/**
 * Lists the starter catalogue (ten real books with covers) in the configured database.
 * Production does this automatically on start; use this to try it locally.
 * Usage: npm run catalog -w server
 */
import { connectDB, disconnectDB } from '../src/config/db.js';
import { importCatalog } from '../src/services/catalog.service.js';

try {
  await connectDB();
  const added = await importCatalog();
  console.log(added ? `Listed ${added} catalogue book(s).` : 'The catalogue is already listed.');
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
