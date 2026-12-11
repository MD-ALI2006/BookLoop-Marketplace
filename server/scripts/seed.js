/**
 * Seeds the database with demo users and listings so the UI has something to show.
 * Re-running it replaces only the demo accounts and their data; real sign-ups are kept.
 * Usage: npm run seed            (refuses to run when NODE_ENV=production)
 * Demo sign-in for every seeded account: password "bookloop123".
 */
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { Book } from '../src/models/Book.js';
import { BuyRequest } from '../src/models/BuyRequest.js';
import { Notification } from '../src/models/Notification.js';
import { User } from '../src/models/User.js';
import { deleteImages } from '../src/services/image.service.js';
import { notices } from '../src/services/notification.service.js';

if (env.isProduction) {
  console.error('Refusing to seed a production database.');
  process.exit(1);
}

const PASSWORD = 'bookloop123';

const users = [
  { name: 'Ananya Rao', email: 'ananya@bookloop.test', phone: '9845012345', college: 'Atria Institute of Technology' },
  { name: 'Rahul Menon', email: 'rahul@bookloop.test', phone: '9740023456', college: 'RV College of Engineering' },
  { name: 'Sara Khan', email: 'sara@bookloop.test', phone: '9611034567', college: 'Christ University' },
];

const books = [
  ['Introduction to Algorithms', 'Cormen, Leiserson, Rivest, Stein', 'Computer Science', 'good', 650, 1450, '3rd', 'Yelahanka, Bengaluru', 'Some pencil notes in the graph chapters. Binding is tight.'],
  ['Operating System Concepts', 'Silberschatz, Galvin, Gagne', 'Computer Science', 'like-new', 520, 999, '10th', 'Hebbal, Bengaluru', 'Used for one semester. No highlighting.'],
  ['Computer Networks', 'Andrew S. Tanenbaum', 'Computer Science', 'fair', 300, 895, '5th', 'RT Nagar, Bengaluru', 'Cover has a crease, all pages intact.'],
  ['Engineering Mathematics', 'B.S. Grewal', 'Engineering', 'worn', 180, 750, '44th', 'Yelahanka, Bengaluru', 'Heavily used but every page is readable. Good for practice problems.'],
  ['Database System Concepts', 'Silberschatz, Korth, Sudarshan', 'Computer Science', 'good', 480, 1100, '7th', 'Jayanagar, Bengaluru', ''],
  ['Let Us C', 'Yashavant Kanetkar', 'Computer Science', 'good', 150, 399, '17th', 'Hebbal, Bengaluru', 'Perfect for first-years.'],
  ['Concepts of Physics Vol. 1', 'H.C. Verma', 'Competitive exams', 'good', 220, 495, '', 'Malleshwaram, Bengaluru', 'Solved examples marked with sticky notes.'],
  ['Indian Polity', 'M. Laxmikanth', 'Competitive exams', 'like-new', 450, 825, '7th', 'Indiranagar, Bengaluru', 'Bought for UPSC prelims, barely opened.'],
  ['Principles of Economics', 'N. Gregory Mankiw', 'Commerce', 'good', 400, 950, '8th', 'Koramangala, Bengaluru', ''],
  ['Financial Accounting', 'T.S. Grewal', 'Commerce', 'fair', 160, 520, '', 'Jayanagar, Bengaluru', 'Some answers filled in with pencil, erasable.'],
  ['Gray’s Anatomy for Students', 'Drake, Vogl, Mitchell', 'Medical', 'good', 1200, 3200, '4th', 'Basavanagudi, Bengaluru', 'Excellent illustrations, minimal wear.'],
  ['The God of Small Things', 'Arundhati Roy', 'Fiction', 'like-new', 180, 399, '', 'Indiranagar, Bengaluru', ''],
  ['Wings of Fire', 'A.P.J. Abdul Kalam', 'Non-fiction', 'good', 120, 299, '', 'RT Nagar, Bengaluru', 'A gift copy, read once.'],
  ['Sapiens', 'Yuval Noah Harari', 'Non-fiction', 'good', 280, 599, '', 'Koramangala, Bengaluru', ''],
  ['Organic Chemistry', 'Morrison and Boyd', 'Science', 'fair', 350, 1095, '7th', 'Malleshwaram, Bengaluru', ''],
];

/**
 * Removes the previous demo data only: the demo accounts, their listings and every request
 * touching them, plus references to those listings in other users' saved lists and carts.
 * Accounts people registered themselves are never touched.
 */
async function removeDemoData() {
  const demoUsers = await User.find({ email: { $in: users.map((u) => u.email) } }).select('_id');
  const userIds = demoUsers.map((u) => u._id);
  const demoBooks = await Book.find({ seller: { $in: userIds } }).select('_id images');
  const bookIds = demoBooks.map((b) => b._id);

  await BuyRequest.deleteMany({ $or: [{ book: { $in: bookIds } }, { buyer: { $in: userIds } }, { seller: { $in: userIds } }] });
  await User.updateMany({}, { $pull: { saved: { $in: bookIds }, cart: { $in: bookIds } } });
  await Notification.deleteMany({ user: { $in: userIds } });
  await Book.deleteMany({ _id: { $in: bookIds } });
  await User.deleteMany({ _id: { $in: userIds } });
  await deleteImages(demoBooks.flatMap((b) => b.images));
}

async function seed() {
  await connectDB();
  await removeDemoData();

  // .create() runs the pre-save hook, so passwords are hashed.
  const created = await User.create(users.map((u) => ({ ...u, password: PASSWORD, acceptedTermsAt: new Date() })));

  const now = Date.now();
  const thisYear = new Date().getFullYear();
  const listed = await Book.insertMany(
    books.map(([title, author, category, condition, price, mrp, edition, location, description], i) => ({
      title,
      author,
      category,
      condition,
      price,
      mrp,
      edition,
      purchaseYear: thisYear - (i % 5),
      location,
      description,
      images: [],
      views: ((i * 13) % 37) + 3,
      seller: created[i % created.length]._id,
      // Stagger timestamps so "newest" ordering is meaningful.
      createdAt: new Date(now - i * 1000 * 60 * 60 * 7),
      updatedAt: new Date(now - i * 1000 * 60 * 60 * 7),
    })),
  );

  // One finished sale so the purchase history has something to show: Rahul bought a book
  // from Sara (her first listing).
  const [ananya, rahul, sara] = created;
  const soldBook = listed.find((b) => b.seller.equals(sara._id));
  await Book.updateOne({ _id: soldBook._id }, { status: 'sold' });
  await BuyRequest.create({
    book: soldBook._id,
    buyer: rahul._id,
    seller: sara._id,
    message: 'Can we meet at the main gate on Friday?',
    status: 'completed',
    purchase: {
      title: soldBook.title,
      author: soldBook.author,
      category: soldBook.category,
      condition: soldBook.condition,
      purchaseYear: soldBook.purchaseYear,
      price: soldBook.price,
      completedAt: new Date(now - 1000 * 60 * 60 * 30),
    },
  });
  // And one request waiting for Ananya's reply, so her header badge shows.
  const ananyaBook = listed.find((b) => b.seller.equals(ananya._id));
  await BuyRequest.create({
    book: ananyaBook._id,
    buyer: sara._id,
    seller: ananya._id,
    message: 'Is this still available? I can pick it up this week.',
  });

  // Matching notifications, so the bell has something to show.
  await Notification.create([
    { user: ananya._id, ...notices.requestReceived(sara.name, ananyaBook.title) },
    { user: rahul._id, ...notices.purchaseCompleted(soldBook.title) },
  ]);

  console.log(`Seeded ${created.length} demo users and ${books.length} books (other accounts were left as they are).`);
  console.log(`Sign in with any of: ${users.map((u) => u.email).join(', ')} / password "${PASSWORD}"`);
  await disconnectDB();
}

seed().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
