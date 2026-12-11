import { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { PageLoading } from './components/EmptyState.jsx';
import { Layout } from './components/Layout.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { AuthProvider } from './context/AuthProvider.jsx';
import { ToastProvider } from './context/ToastProvider.jsx';
import HomePage from './pages/HomePage.jsx';

// Route-level code splitting: only the home page ships in the initial bundle.
const BrowsePage = lazy(() => import('./pages/BrowsePage.jsx'));
const BookDetailPage = lazy(() => import('./pages/BookDetailPage.jsx'));
const SellPage = lazy(() => import('./pages/SellPage.jsx'));
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const EditBookPage = lazy(() => import('./pages/EditBookPage.jsx'));
const SellerPage = lazy(() => import('./pages/SellerPage.jsx'));
const CartPage = lazy(() => import('./pages/CartPage.jsx'));
const AccountPage = lazy(() => import('./pages/AccountPage.jsx'));
const TermsPage = lazy(() => import('./pages/LegalPages.jsx').then((m) => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() => import('./pages/LegalPages.jsx').then((m) => ({ default: m.PrivacyPage })));
const LoginPage = lazy(() => import('./pages/AuthPages.jsx').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/AuthPages.jsx').then((m) => ({ default: m.RegisterPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'));

const page = (Component) => (
  <Suspense fallback={<PageLoading />}>
    <Component />
  </Suspense>
);

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'books', element: page(BrowsePage) },
      { path: 'books/:id', element: page(BookDetailPage) },
      { path: 'sellers/:id', element: page(SellerPage) },
      { path: 'login', element: page(LoginPage) },
      { path: 'register', element: page(RegisterPage) },
      { path: 'terms', element: page(TermsPage) },
      { path: 'privacy', element: page(PrivacyPage) },
      {
        element: <ProtectedRoute />,
        children: [
          { path: 'sell', element: page(SellPage) },
          { path: 'dashboard', element: page(DashboardPage) },
          { path: 'books/:id/edit', element: page(EditBookPage) },
          { path: 'cart', element: page(CartPage) },
          { path: 'account', element: page(AccountPage) },
        ],
      },
      { path: '*', element: page(NotFoundPage) },
    ],
  },
]);

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </ToastProvider>
  );
}
