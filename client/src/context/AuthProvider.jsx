import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { authApi } from '../api/auth.js';
import { cartApi } from '../api/cart.js';
import { savedApi } from '../api/users.js';
import { AuthContext } from './contexts.js';

/**
 * Holds the signed-in user (including their saved-book and cart ids). The session itself is an
 * httpOnly cookie the browser manages; on load we ask the server who we are, so nothing
 * sensitive is kept in localStorage.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const userRef = useRef(null);
  userRef.current = user;

  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((res) => active && setUser(res.user))
      .catch(() => active && setUser(null))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const res = await authApi.login(credentials);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (details) => {
    const res = await authApi.register(details);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  /**
   * Optimistically flips a book's saved state, then reconciles with the server's list.
   * Rolls back and rethrows on failure so the caller can show an error.
   */
  const toggleSaved = useCallback(async (bookId) => {
    const current = userRef.current;
    if (!current) throw new Error('Sign in to save books');
    const wasSaved = current.saved?.includes(bookId);
    const previous = current.saved ?? [];
    setUser((u) => ({ ...u, saved: wasSaved ? previous.filter((id) => id !== bookId) : [...previous, bookId] }));
    try {
      const res = wasSaved ? await savedApi.unsave(bookId) : await savedApi.save(bookId);
      setUser((u) => (u ? { ...u, saved: res.saved } : u));
      return !wasSaved;
    } catch (err) {
      setUser((u) => (u ? { ...u, saved: previous } : u));
      throw err;
    }
  }, []);

  /** Adds a book to the cart (optimistically), keeping the server's list as the truth. */
  const addToCart = useCallback(async (bookId) => {
    const previous = userRef.current?.cart ?? [];
    if (!userRef.current) throw new Error('Sign in to use the cart');
    if (!previous.includes(bookId)) setUser((u) => ({ ...u, cart: [...previous, bookId] }));
    try {
      const res = await cartApi.add(bookId);
      setUser((u) => (u ? { ...u, cart: res.cart } : u));
    } catch (err) {
      setUser((u) => (u ? { ...u, cart: previous } : u));
      throw err;
    }
  }, []);

  const removeFromCart = useCallback(async (bookId) => {
    const previous = userRef.current?.cart ?? [];
    setUser((u) => (u ? { ...u, cart: previous.filter((id) => id !== bookId) } : u));
    try {
      const res = await cartApi.remove(bookId);
      setUser((u) => (u ? { ...u, cart: res.cart } : u));
    } catch (err) {
      setUser((u) => (u ? { ...u, cart: previous } : u));
      throw err;
    }
  }, []);

  /** Replaces the cart ids after the server changed them (checkout, a direct request). */
  const setCartIds = useCallback((cart) => setUser((u) => (u ? { ...u, cart } : u)), []);

  /** Saves account changes (name, phone, college) and updates the signed-in user. */
  const updateAccount = useCallback(async (changes) => {
    const res = await authApi.updateMe(changes);
    setUser(res.user);
    return res.user;
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, toggleSaved, addToCart, removeFromCart, setCartIds, updateAccount }),
    [user, loading, login, register, logout, toggleSaved, addToCart, removeFromCart, setCartIds, updateAccount],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
