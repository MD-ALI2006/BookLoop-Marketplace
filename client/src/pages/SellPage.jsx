import { useNavigate } from 'react-router';
import { booksApi } from '../api/books.js';
import { BookForm } from '../components/BookForm.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useToast } from '../hooks/useToast.js';

export default function SellPage() {
  useDocumentTitle('Sell a book');
  const navigate = useNavigate();
  const toast = useToast();

  async function publish(values, items) {
    const form = new FormData();
    for (const [key, value] of Object.entries(values)) {
      if (value !== '') form.append(key, value.trim());
    }
    items.forEach((item) => form.append('images', item.file));

    const { book } = await booksApi.create(form);
    toast.success('Listing published');
    navigate(`/books/${book._id}`);
  }

  return (
    <div className="container page">
      <header className="page-head">
        <div>
          <h1 className="page-title">Sell a book</h1>
          <p className="page-sub">Listing is free. Buyers send you a request, and you choose who to sell to.</p>
        </div>
      </header>
      <BookForm submitLabel="Publish listing" onSubmit={publish} />
    </div>
  );
}
