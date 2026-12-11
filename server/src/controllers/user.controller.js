import { Book } from '../models/Book.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

/** Public seller profile: name, college, join date, their available books and a sold count. */
export async function getSeller(req, res) {
  const { id } = req.valid.params;
  const user = await User.findById(id).select('name college createdAt').lean();
  if (!user) throw ApiError.notFound('This seller does not exist');

  const [books, soldCount] = await Promise.all([
    Book.find({ seller: id, status: 'available' }).sort({ createdAt: -1 }).limit(48).select('-views').lean(),
    Book.countDocuments({ seller: id, status: 'sold' }),
  ]);

  res.json({ seller: user, books, stats: { available: books.length, sold: soldCount } });
}
