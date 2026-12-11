import { useState } from 'react';
import { useAuth } from '../hooks/useAuth.js';
import { useToast } from '../hooks/useToast.js';
import { Button } from './Button.jsx';

/** "Add to cart" for a book; once it's in the cart, offers a link to the cart instead. */
export function CartButton({ bookId }) {
  const { user, addToCart } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const inCart = Boolean(user?.cart?.includes(bookId));

  if (inCart) {
    return (
      <Button variant="secondary" to="/cart" block>
        In your cart · View cart
      </Button>
    );
  }

  async function add() {
    setBusy(true);
    try {
      await addToCart(bookId);
      toast.success('Added to your cart');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="secondary" onClick={add} loading={busy} block>
      Add to cart
    </Button>
  );
}
