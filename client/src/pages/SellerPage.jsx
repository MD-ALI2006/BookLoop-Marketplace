import { useParams } from 'react-router';
import { usersApi } from '../api/users.js';
import { BookGrid } from '../components/BookTile.jsx';
import { Button } from '../components/Button.jsx';
import { EmptyState, ErrorState, PageLoading } from '../components/EmptyState.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { initials } from '../utils/format.js';

export default function SellerPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useAsync((signal) => usersApi.seller(id, signal), [id]);
  useDocumentTitle(data ? `${data.seller.name}’s books` : 'Seller');

  if (loading && !data) return <PageLoading />;
  if (error) {
    return (
      <div className="container page">
        {error.status === 404 || error.status === 400 ? (
          <EmptyState title="This seller isn’t here" action={<Button to="/books">Browse books</Button>}>
            The account may have been closed, or the link is incomplete.
          </EmptyState>
        ) : (
          <ErrorState error={error} onRetry={reload} />
        )}
      </div>
    );
  }

  const { seller, books, stats } = data;
  const firstName = seller.name.split(' ')[0];

  return (
    <div className="container page">
      <header className="profile-head">
        <span className="avatar" aria-hidden="true">
          {initials(seller.name)}
        </span>
        <div>
          <h1 className="page-title">{seller.name}</h1>
          <p className="page-sub">
            {seller.college ? `${seller.college} · ` : ''}On BookLoop since {new Date(seller.createdAt).getFullYear()}
          </p>
        </div>
        <dl className="profile-stats">
          <div>
            <dt>For sale</dt>
            <dd>{stats.available}</dd>
          </div>
          <div>
            <dt>Sold</dt>
            <dd>{stats.sold}</dd>
          </div>
        </dl>
      </header>

      <h2 className="section-title" style={{ marginBottom: 'var(--s-6)' }}>
        Books from {firstName}
      </h2>
      {books.length ? (
        <BookGrid books={books} />
      ) : (
        <EmptyState title={`${firstName} has nothing for sale right now`} action={<Button to="/books">Browse all books</Button>} />
      )}
    </div>
  );
}
