import { Button } from '../components/Button.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <div className="container page">
      <EmptyState title="This page isn’t on the shelf" action={<Button to="/books">Browse books</Button>}>
        The link may be old or mistyped.
      </EmptyState>
    </div>
  );
}
