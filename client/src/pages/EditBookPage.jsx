import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router';
import { imageUrl } from '../api/client.js';
import { booksApi } from '../api/books.js';
import { BookForm } from '../components/BookForm.jsx';
import { Button } from '../components/Button.jsx';
import { EmptyState, ErrorState, PageLoading } from '../components/EmptyState.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useToast } from '../hooks/useToast.js';
import { existingItem } from '../utils/photoItems.js';

function toFormValues(book) {
  return {
    title: book.title,
    author: book.author,
    isbn: book.isbn ?? '',
    edition: book.edition ?? '',
    purchaseYear: book.purchaseYear ? String(book.purchaseYear) : '',
    category: book.category,
    condition: book.condition,
    price: String(book.price),
    mrp: book.mrp != null ? String(book.mrp) : '',
    location: book.location,
    description: book.description ?? '',
  };
}

function photosChanged(original, items) {
  return (
    items.length !== original.length ||
    items.some((item, i) => !item.existing || item.existing.publicId !== original[i].publicId)
  );
}

export default function EditBookPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data, error, loading, reload } = useAsync((signal) => booksApi.get(id, signal), [id]);
  useDocumentTitle(data ? `Edit ${data.book.title}` : 'Edit listing');

  const initialItems = useMemo(
    () => (data ? data.book.images.map((img) => existingItem(img, imageUrl(img.url))) : []),
    [data],
  );

  if (loading && !data) return <PageLoading />;
  if (error) {
    return (
      <div className="container page">
        {error.status === 404 || error.status === 400 ? (
          <EmptyState title="This listing isn’t here" action={<Button to="/dashboard">Back to My books</Button>}>
            It may have been deleted.
          </EmptyState>
        ) : (
          <ErrorState error={error} onRetry={reload} />
        )}
      </div>
    );
  }

  const { book, viewer } = data;
  if (!viewer.isOwner) {
    return (
      <div className="container page">
        <EmptyState title="You can only edit your own listings" action={<Button to={`/books/${book._id}`}>View this book</Button>} />
      </div>
    );
  }

  async function save(values, items) {
    // Text fields first: if they fail validation, no photos have been touched yet.
    await booksApi.update(book._id, {
      title: values.title.trim(),
      author: values.author.trim(),
      isbn: values.isbn.trim(),
      edition: values.edition.trim(),
      purchaseYear: Number(values.purchaseYear),
      category: values.category,
      condition: values.condition,
      price: Number(values.price),
      mrp: values.mrp === '' ? null : Number(values.mrp),
      location: values.location.trim(),
      description: values.description.trim(),
    });

    if (photosChanged(book.images, items)) {
      const form = new FormData();
      form.append('keep', JSON.stringify(items.filter((i) => i.existing).map((i) => i.existing.publicId)));
      items.filter((i) => i.file).forEach((i) => form.append('images', i.file));
      // Full order, so a newly added photo can also be moved in front of existing ones.
      let n = 0;
      form.append('order', JSON.stringify(items.map((i) => (i.existing ? i.existing.publicId : `new:${n++}`))));
      await booksApi.replacePhotos(book._id, form);
    }

    toast.success('Changes saved');
    navigate(`/books/${book._id}`);
  }

  return (
    <div className="container page">
      <header className="page-head">
        <div>
          <h1 className="page-title">Edit listing</h1>
          <p className="page-sub">Changes show up for buyers straight away.</p>
        </div>
      </header>
      <BookForm
        key={book._id}
        initialValues={toFormValues(book)}
        initialItems={initialItems}
        minPhotos={book.images.length ? 1 : 0}
        submitLabel="Save changes"
        onSubmit={save}
      />
    </div>
  );
}
