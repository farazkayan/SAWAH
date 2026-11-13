import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase, isSupabaseConfigured } from './supabase';

export interface AdminAuthUser {
  id: string;
  uid: string;
  email: string;
  role?: string;
}

interface AuthContextType {
  user: AdminAuthUser | null;
  loading: boolean;
  logout: () => Promise<void>;
  isConfigured: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();

  const [user, setUser] = useState<AdminAuthUser | null>(() => {
    if (configured) return null;
    try {
      const local = typeof window !== 'undefined' ? localStorage.getItem('sawah_admin_session') : null;
      return local ? JSON.parse(local) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => {
    if (configured) return true;
    try {
      return !localStorage.getItem('sawah_admin_session');
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!configured) {
      // In local dev without Supabase configured yet, check demo session or remain unauthenticated
      try {
        const localAdmin = localStorage.getItem('sawah_admin_session');
        setUser(localAdmin ? JSON.parse(localAdmin) : null);
      } catch {
        setUser(null);
      }
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user && session.user.email) {
        setUser({
          id: session.user.id,
          uid: session.user.id,
          email: session.user.email,
        });
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user && session.user.email) {
        setUser({
          id: session.user.id,
          uid: session.user.id,
          email: session.user.email,
        });
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [configured]);

  const logout = async () => {
    if (isSupabaseConfigured()) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem('sawah_admin_session');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, logout, isConfigured: isSupabaseConfigured() }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
