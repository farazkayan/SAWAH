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
  authError: string | null;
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
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) {
      try {
        const localAdmin = localStorage.getItem('sawah_admin_session');
        setUser(localAdmin ? JSON.parse(localAdmin) : null);
      } catch {
        setUser(null);
      }
      setLoading(false);
      return;
    }

    let isMounted = true;
    let verifyCounter = 0;

    const verifyAdminSession = async (session: { user?: { id: string; email?: string | null } } | null) => {
      const currentAttempt = ++verifyCounter;

      if (!session?.user || !session.user.email) {
        if (isMounted && currentAttempt === verifyCounter) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      try {
        const { data: adminRecord, error: adminCheckError } = await supabase
          .from('admin_users')
          .select('id, role')
          .eq('user_id', session.user.id)
          .maybeSingle();

        if (!isMounted || currentAttempt !== verifyCounter) return;

        if (adminCheckError || !adminRecord) {
          await supabase.auth.signOut();
          if (!isMounted || currentAttempt !== verifyCounter) return;
          setUser(null);
          setAuthError('Access restricted: This account is not listed in authorized admin records.');
          setLoading(false);
          return;
        }

        setAuthError(null);
        setUser({
          id: session.user.id,
          uid: session.user.id,
          email: session.user.email,
          role: adminRecord.role || 'admin',
        });
        setLoading(false);
      } catch {
        if (!isMounted || currentAttempt !== verifyCounter) return;
        await supabase.auth.signOut().catch(() => {});
        setUser(null);
        setAuthError('Unable to verify administrator permissions. Please sign in again.');
        setLoading(false);
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      verifyAdminSession(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        verifyCounter++;
        if (isMounted) {
          setUser(null);
          setLoading(false);
        }
        return;
      }
      verifyAdminSession(session);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [configured]);

  const logout = async () => {
    if (isSupabaseConfigured()) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem('sawah_admin_session');
    localStorage.removeItem('sawah_admin_orders');
    setAuthError(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, authError, logout, isConfigured: isSupabaseConfigured() }}>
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
