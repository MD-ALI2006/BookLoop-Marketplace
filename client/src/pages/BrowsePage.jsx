import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { booksApi } from '../api/books.js';
import { BookGrid } from '../components/BookTile.jsx';
import { Button } from '../components/Button.jsx';
import { EmptyState, ErrorState } from '../components/EmptyState.jsx';
import { Pagination } from '../components/Pagination.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { CATEGORIES, CONDITIONS, SORTS } from '../utils/constants.js';

const FILTER_KEYS = ['q', 'category', 'condition', 'minPrice', 'maxPrice', 'sort', 'page'];

export default function BrowsePage() {
  // The URL is the single source of truth for filters, so results are shareable and
  // the back button works as expected.
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) ?? '']));
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Text inputs update local state immediately and the URL after a pause.
  const [q, setQ] = useState(filters.q);
  const [minPrice, setMinPrice] = useState(filters.minPrice);
  const [maxPrice, setMaxPrice] = useState(filters.maxPrice);
  // Debounce a primitive (not an object) so identity doesn't change on every render.
  const debouncedKey = useDebounce(JSON.stringify({ q, minPrice, maxPrice }), 400);

  useDocumentTitle(filters.category || (filters.q ? `“${filters.q}”` : 'Browse books'));

  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === '' || value == null) next.delete(key);
      else next.set(key, value);
    }
    if (!('page' in changes)) next.delete('page'); // any filter change resets pagination
    setParams(next, { replace: true });
  }

  useEffect(() => {
    const debounced = JSON.parse(debouncedKey);
    if (debounced.q !== filters.q || debounced.minPrice !== filters.minPrice || debounced.maxPrice !== filters.maxPrice) {
      update({
        q: debounced.q.trim(),
        minPrice: /^\d+$/.test(debounced.minPrice) ? debounced.minPrice : '',
        maxPrice: /^\d+$/.test(debounced.maxPrice) ? debounced.maxPrice : '',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedKey]);

  const query = params.toString();
  const { data, error, loading, reload } = useAsync(
    (signal) => booksApi.list(Object.fromEntries(new URLSearchParams(query)), signal),
    [query],
  );

  const activeCount = ['category', 'condition', 'minPrice', 'maxPrice'].filter((k) => filters[k]).length;

  function clearAll() {
    setQ('');
    setMinPrice('');
    setMaxPrice('');
    setParams(new URLSearchParams(), { replace: true });
  }

  return (
    <div className="container page">
      <header className="page-head">
        <div>
          <h1 className="page-title">{filters.category || 'Browse books'}</h1>
          <p className="page-sub">Pre-owned books listed by students. Prices in rupees, pickup in person.</p>
        </div>
      </header>

      <div className="browse">
        <div>
          <Button
            variant="secondary"
            className="filters-toggle"
            aria-expanded={filtersOpen}
            aria-controls="filters"
            onClick={() => setFiltersOpen((o) => !o)}
          >
            Filters{activeCount ? ` (${activeCount})` : ''}
          </Button>

          <aside id="filters" className="filters" data-open={filtersOpen} aria-label="Filters">
            <div className="field">
              <label htmlFor="filter-q" className="filters__legend">
                Search
              </label>
              <input
                id="filter-q"
                className="input"
                type="search"
                placeholder="Title, author or ISBN"
                value={q}
                maxLength={100}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>

            <fieldset className="filters__group">
              <legend className="filters__legend">Category</legend>
              <label className="filters__option">
                <input type="radio" name="category" checked={!filters.category} onChange={() => update({ category: '' })} />
                All categories
              </label>
              {CATEGORIES.map((c) => (
                <label key={c} className="filters__option">
                  <input
                    type="radio"
                    name="category"
                    checked={filters.category === c}
                    onChange={() => update({ category: c })}
                  />
                  {c}
                </label>
              ))}
            </fieldset>

            <fieldset className="filters__group">
              <legend className="filters__legend">Condition</legend>
              <label className="filters__option">
                <input type="radio" name="condition" checked={!filters.condition} onChange={() => update({ condition: '' })} />
                Any condition
              </label>
              {CONDITIONS.map((c) => (
                <label key={c.value} className="filters__option">
                  <input
                    type="radio"
                    name="condition"
                    checked={filters.condition === c.value}
                    onChange={() => update({ condition: c.value })}
                  />
                  {c.label}
                </label>
              ))}
            </fieldset>

            <fieldset className="filters__group">
              <legend className="filters__legend">Price (₹)</legend>
              <div className="filters__price">
                <input
                  className="input"
                  inputMode="numeric"
                  placeholder="Min"
                  aria-label="Minimum price"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value.replace(/\D/g, ''))}
                />
                <input
                  className="input"
                  inputMode="numeric"
                  placeholder="Max"
                  aria-label="Maximum price"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, ''))}
                />
              </div>
            </fieldset>

            {(activeCount > 0 || filters.q) && (
              <Button variant="ghost" size="sm" onClick={clearAll}>
                Clear all filters
              </Button>
            )}
          </aside>
        </div>

        <section aria-live="polite" aria-busy={loading}>
          <div className="results-bar">
            <span>
              {loading && !data ? 'Searching…' : `${data?.total ?? 0} ${data?.total === 1 ? 'book' : 'books'}`}
              {filters.q && ` matching “${filters.q}”`}
            </span>
            <label>
              <span className="visually-hidden">Sort by</span>
              <select
                className="select"
                value={filters.sort || 'newest'}
                onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })}
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error ? (
            <ErrorState error={error} onRetry={reload} />
          ) : !loading && data?.items.length === 0 ? (
            <EmptyState
              title="No books match these filters"
              action={
                <Button variant="secondary" onClick={clearAll}>
                  Clear filters
                </Button>
              }
            >
              Try a shorter search or a different category. New books are listed every day.
            </EmptyState>
          ) : (
            <BookGrid books={data?.items ?? []} loading={loading} />
          )}

          {data && (
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              onChange={(page) => {
                update({ page: page > 1 ? String(page) : '' });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
        </section>
      </div>
    </div>
  );
}
