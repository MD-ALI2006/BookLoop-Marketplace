// Must be imported before anything that reads config. Uses a separate database
// so tests never touch development data.
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/bookloop_marketplace_test';
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-for-the-schema';
process.env.CLOUDINARY_CLOUD_NAME = '';
process.env.CLOUDINARY_API_KEY = '';
process.env.CLOUDINARY_API_SECRET = '';
