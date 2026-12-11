import { createContext } from 'react';

// Context objects live in their own module so provider files only export components
// (keeps React Fast Refresh working).
export const AuthContext = createContext(null);
export const ToastContext = createContext(null);
