'use client';

import { createContext, useContext, useEffect, useRef, useState, useCallback, ReactNode } from 'react';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'BUYER' | 'SELLER' | 'ADMIN';
  // Rempli uniquement pour les vendeurs ayant déjà créé leur boutique
  store: { id: string; name: string; slug: string } | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  loading: boolean; // vrai pendant la tentative de reconnexion silencieuse au chargement
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    email: string;
    phone: string;
    password: string;
    firstName: string;
    lastName: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  // Exposé pour que le client GraphQL (voir lib/graphql/client.ts) puisse rafraîchir
  // lui-même l'access token quand une requête reçoit un 401.
  refreshAccessToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Si plusieurs requêtes GraphQL expirent en même temps, elles ne doivent pas
  // déclencher 3 appels /api/auth/refresh en parallèle (ça grillerait le refresh
  // token par rotation avant que les autres n'aient pu s'en servir) : elles
  // partagent la même promesse en vol.
  const refreshInFlight = useRef<Promise<string | null> | null>(null);

  const refreshAccessToken = useCallback((): Promise<string | null> => {
    if (refreshInFlight.current) return refreshInFlight.current;

    const promise = (async () => {
      try {
        const res = await fetch('/api/auth/refresh', { method: 'POST' });
        if (!res.ok) {
          setUser(null);
          setAccessToken(null);
          return null;
        }
        const data = await res.json();
        setUser(data.user);
        setAccessToken(data.accessToken);
        return data.accessToken as string;
      } catch {
        setUser(null);
        setAccessToken(null);
        return null;
      } finally {
        refreshInFlight.current = null;
      }
    })();

    refreshInFlight.current = promise;
    return promise;
  }, []);

  // Reconnexion silencieuse au premier chargement : si le navigateur a encore
  // un cookie refreshToken valide d'une visite précédente, l'utilisateur est
  // reconnecté sans avoir à retaper son mot de passe.
  useEffect(() => {
    refreshAccessToken().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error ?? 'Échec de la connexion');
    }
    const data = await res.json();
    setUser(data.user);
    setAccessToken(data.accessToken);
  }, []);

  const register = useCallback(
    async (input: { email: string; phone: string; password: string; firstName: string; lastName: string }) => {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? 'Échec de la création du compte');
      }
      const data = await res.json();
      setUser(data.user);
      setAccessToken(data.accessToken);
    },
    [],
  );

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setAccessToken(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, accessToken, loading, login, register, logout, refreshAccessToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth() doit être utilisé à l’intérieur de <AuthProvider>');
  return ctx;
}