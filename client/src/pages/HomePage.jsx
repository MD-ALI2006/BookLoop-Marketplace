import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { booksApi } from '../api/books.js';
import { BookGrid } from '../components/BookTile.jsx';
import { Button } from '../components/Button.jsx';
import { ErrorState } from '../components/EmptyState.jsx';
import { Shelf } from '../components/Shelf.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const QUICK_CATEGORIES = ['Computer Science', 'Engineering', 'Medical', 'Commerce', 'Competitive exams', 'Fiction'];

export default function HomePage() {
  useDocumentTitle();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const { data, error, loading, reload } = useAsync((signal) => booksApi.list({ limit: 12 }, signal), []);

  const books = data?.items ?? [];

  function search(e) {
    e.preventDefault();
    const query = q.trim();
    navigate(query ? `/books?q=${encodeURIComponent(query)}` : '/books');
  }

  return (
    <div className="container">
      <section className="hero" aria-labelledby="hero-title">
        <div>
          <h1 id="hero-title" className="hero__title">
            Buy the books your seniors already finished.
          </h1>
          <p className="hero__lede">
            BookLoop connects students who need textbooks with the ones who are done with them. Find yours for a
            fraction of the MRP, or list a book in two minutes.
          </p>

          <form className="search-bar" role="search" onSubmit={search}>
            <label htmlFor="hero-search" className="visually-hidden">
              Search by title, author or ISBN
            </label>
            <input
              id="hero-search"
              className="input"
              type="search"
              placeholder="Title, author or ISBN"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              maxLength={100}
            />
            <Button type="submit">Search</Button>
          </form>

          <nav className="quick-cats" aria-label="Popular categories">
            {QUICK_CATEGORIES.map((c) => (
              <Link key={c} to={`/books?category=${encodeURIComponent(c)}`}>
                {c}
              </Link>
            ))}
          </nav>
        </div>

        <div>
          <Shelf books={books.slice(0, 10)} loading={loading} />
          <div className="shelf__caption">
            <span>{loading ? 'Loading the shelf…' : `${data?.total ?? 0} books on the shelf right now`}</span>
            <Link to="/books" className="text-link">
              See all
            </Link>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="how-title">
        <div className="section-head">
          <h2 id="how-title" className="section-title">
            How it works
          </h2>
        </div>
        <ol className="steps">
          <li>
            <h3>List what you’re done with</h3>
            <p>Snap a photo, set a price and say where you can hand it over. Listing is free.</p>
          </li>
          <li>
            <h3>Get buy requests</h3>
            <p>Buyers send a request with an optional offer. Accept the one that works for you.</p>
          </li>
          <li>
            <h3>Meet on campus and swap</h3>
            <p>Once you accept, you both see each other’s email to arrange the pickup. Pay in person.</p>
          </li>
        </ol>
      </section>

      <section className="section" aria-labelledby="recent-title">
        <div className="section-head">
          <h2 id="recent-title" className="section-title">
            Recently listed
          </h2>
          <Link to="/books" className="text-link">
            Browse all books
          </Link>
        </div>
        {error ? <ErrorState error={error} onRetry={reload} /> : <BookGrid books={books.slice(0, 8)} loading={loading} />}
      </section>

      <section className="section">
        <div className="cta-band">
          <div>
            <h2>Have books from last semester?</h2>
            <p>Someone in the year below is about to buy them new. Sell them yours instead.</p>
          </div>
          <Button variant="secondary" to={user ? '/sell' : '/register'}>
            {user ? 'List a book' : 'Create a free account'}
          </Button>
        </div>
      </section>
    </div>
  );
}
