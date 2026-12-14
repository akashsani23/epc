import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useStore } from '../store/store';

// Client-only sign-in. There is no server yet, so credentials are checked
// here against the people list and one demo password. Swap login() for an
// API call when the backend exists; nothing else needs to change.

const KEY = 'epc-platform/auth';
export const DEMO_PASSWORD = 'sitegrid123';

function readSession() {
  try {
    const raw = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { state } = useStore();
  const [session, setSession] = useState(readSession);

  const login = useCallback(
    async ({ email, password, remember }) => {
      await new Promise((r) => setTimeout(r, 450));
      const person = state.people.find((p) => p.email?.toLowerCase() === email.trim().toLowerCase());
      // Admin only for now: the signed-in person must be the admin account.
      if (!person || person.id !== state.session.personId || password !== DEMO_PASSWORD) {
        throw new Error('That email and password do not match an admin account.');
      }
      const s = { personId: person.id, at: new Date().toISOString() };
      (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(s));
      (remember ? sessionStorage : localStorage).removeItem(KEY);
      setSession(s);
    },
    [state.people, state.session.personId],
  );

  const logout = useCallback(() => {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
    setSession(null);
  }, []);

  const value = useMemo(() => ({ session, login, logout }), [session, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}

/** Sends anyone without a session to the login page, then back again. */
export function RequireAuth({ children }) {
  const { session } = useAuth();
  const loc = useLocation();
  if (!session) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return children;
}
