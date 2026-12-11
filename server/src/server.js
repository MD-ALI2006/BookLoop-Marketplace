import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { importCatalog } from './services/catalog.service.js';

async function start() {
  try {
    await connectDB();
  } catch (err) {
    console.error(`Could not connect to MongoDB at ${env.MONGODB_URI.replace(/\/\/.*@/, '//***@')}`);
    console.error(err.message);
    process.exit(1);
  }

  // A fresh production database gets the starter catalogue; existing listings are untouched.
  if (env.isProduction) {
    try {
      const added = await importCatalog();
      if (added) console.log(`Starter catalogue: listed ${added} book(s).`);
    } catch (err) {
      console.error('Could not import the starter catalogue:', err.message);
    }
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    console.log(`Image storage: ${env.cloudinaryEnabled ? 'Cloudinary' : 'local disk (server/uploads)'}`);
  });

  // Graceful shutdown: stop accepting connections, let in-flight requests finish, close the DB.
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down…`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled promise rejection:', reason);
  });
}

start();
