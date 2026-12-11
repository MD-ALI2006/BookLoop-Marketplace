import mongoose from 'mongoose';
import { env } from './env.js';

// Filter on unknown fields is an error, not a silent full-collection match.
// NoSQL-injection protection is handled at the edge: every request body/query/param is parsed
// by a zod schema (see middleware/validate.js), so only plain strings/numbers reach queries,
// and middleware/sanitize.js strips any `$`/`.` keys as defence in depth.
mongoose.set('strictQuery', true);

export async function connectDB(uri = env.MONGODB_URI) {
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    // Indexes are built explicitly below instead of in the background, so a missing unique
    // index (e.g. on users.email) is created before the first request, in every environment.
    autoIndex: false,
  });
  // createIndexes only adds missing indexes; it never drops or rebuilds existing ones.
  await Promise.all(Object.values(mongoose.models).map((model) => model.createIndexes()));
  if (!env.isTest) {
    console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  }
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.connection.close();
}
