import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured, CustomerProfile, CustomerAddress } from '../services/supabase';
import { clearStoredOrders } from '../services/order-service';
import { clearUploadSession } from '../utils/upload-session';
import { useRouter } from './RouterContext';

export type AuthModalView = 'sign-in' | 'sign-up' | 'forgot-password' | 'verification-pending';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: CustomerProfile | null;
  addresses: CustomerAddress[];
  loading: boolean;
  isConfigured: boolean;
  isEmailVerified: boolean;
  guestSessionId: string;
  // Auth Operations
  signInWithEmail: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUpWithEmail: (email: string, password: string, fullName: string, phone: string) => Promise<{ error: Error | null }>;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  resendVerificationEmail: (email: string) => Promise<{ error: Error | null }>;
  resetPasswordForEmail: (email: string) => Promise<{ error: Error | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: Error | null }>;
  // Profile & Address Operations
  fetchAddresses: () => Promise<void>;
  addAddress: (address: Omit<CustomerAddress, 'id' | 'userId'>) => Promise<CustomerAddress | null>;
  updateAddress: (id: string, address: Partial<CustomerAddress>) => Promise<CustomerAddress | null>;
  deleteAddress: (id: string) => Promise<void>;
  updateProfile: (updates: Partial<CustomerProfile>) => Promise<void>;
  // Auth Modal Controls
  isAuthModalOpen: boolean;
  authModalView: AuthModalView;
  authReturnTo: string | null;
  openAuthModal: (view?: AuthModalView, returnTo?: string) => void;
  closeAuthModal: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const GUEST_SESSION_KEY = 'sawah_guest_session_id';

// Google sign-in leaves the site, so the page to come back to is kept for this tab only
const OAUTH_RETURN_KEY = 'sawah_oauth_return';

/** Reads and clears the saved page. Only paths on this site are accepted. */
function takeOAuthReturnPath(): string | null {
  try {
    const saved = sessionStorage.getItem(OAUTH_RETURN_KEY);
    sessionStorage.removeItem(OAUTH_RETURN_KEY);
    return saved && /^\/(?![/\\])/.test(saved) && saved !== '/account' ? saved : null;
  } catch {
    return null;
  }
}

function getOrCreateGuestSessionId(): string {
  try {
    let id = localStorage.getItem(GUEST_SESSION_KEY);
    if (!id) {
      id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `guest-${Date.now()}`;
      localStorage.setItem(GUEST_SESSION_KEY, id);
    }
    return id;
  } catch {
    return `guest-${Date.now()}`;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [guestSessionId] = useState(getOrCreateGuestSessionId);
  const { navigate } = useRouter();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  // Modal UI State
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalView, setAuthModalView] = useState<AuthModalView>('sign-in');
  const [authReturnTo, setAuthReturnTo] = useState<string | null>(null);

  const openAuthModal = useCallback((view: AuthModalView = 'sign-in', returnTo?: string) => {
    setAuthModalView(view);
    if (returnTo) setAuthReturnTo(returnTo);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  const isEmailVerified = Boolean(user && user.email_confirmed_at);

  const fetchProfile = useCallback(async (userId: string) => {
    if (!isSupabaseConfigured()) return;
    try {
      const { data, error } = await supabase
        .from('customer_profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (!error && data) {
        setProfile({
          id: data.id,
          email: data.email || '',
          fullName: data.full_name || '',
          phone: data.phone || '',
          defaultCityZone: data.default_city_zone,
          defaultAddress: data.default_address,
        });
      }
    } catch (err) {
      console.warn('Failed to fetch customer profile:', err);
    }
  }, []);

  const fetchAddresses = useCallback(async () => {
    if (!isSupabaseConfigured() || !user) return;
    try {
      const { data, error } = await supabase
        .from('customer_addresses')
        .select('*')
        .eq('user_id', user.id)
        .order('is_default', { ascending: false });

      if (!error && data) {
        setAddresses(
          data.map((item) => ({
            id: item.id,
            userId: item.user_id,
            fullName: item.full_name,
            phoneNumber: item.phone_number,
            addressLine: item.address_line,
            cityZone: item.city_zone,
            postalCode: item.postal_code,
            specialNotes: item.special_notes,
            isDefault: item.is_default,
          }))
        );
      }
    } catch (err) {
      console.warn('Failed to load addresses:', err);
    }
  }, [user]);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    const oauthReturnPath = takeOAuthReturnPath();

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          fetchProfile(session.user.id);
          if (oauthReturnPath) navigateRef.current(oauthReturnPath, { replace: true });
        }
      })
      .catch((err) => {
        console.warn('Could not restore the session:', err);
      })
      .finally(() => setLoading(false));

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setProfile(null);
        setAddresses([]);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [fetchProfile]);

  useEffect(() => {
    if (user) {
      fetchAddresses();
    }
  }, [user, fetchAddresses]);

  const signInWithEmail = async (email: string, password: string) => {
    if (!isSupabaseConfigured()) {
      return { error: new Error('Supabase project connection is not yet configured.') };
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signUpWithEmail = async (email: string, password: string, fullName: string, phone: string) => {
    if (!isSupabaseConfigured()) {
      return { error: new Error('Supabase project connection is not yet configured.') };
    }
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          phone,
        },
        emailRedirectTo: `${window.location.origin}/account`,
      },
    });
    return { error };
  };

  const signInWithGoogle = async () => {
    if (!isSupabaseConfigured()) {
      return { error: new Error('Supabase project connection is not yet configured.') };
    }
    try {
      if (authReturnTo) sessionStorage.setItem(OAUTH_RETURN_KEY, authReturnTo);
    } catch {
      // Without storage the customer simply lands on their account page
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/account`,
      },
    });
    return { error };
  };

  const signOut = async () => {
    clearStoredOrders();
    clearUploadSession(); // clears sawah_upload_session_token from memory and sessionStorage
    if (!isSupabaseConfigured()) return;
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setAddresses([]);
  };

  const resendVerificationEmail = async (email: string) => {
    if (!isSupabaseConfigured()) {
      return { error: new Error('Supabase project connection is not yet configured.') };
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/account`,
      },
    });
    return { error };
  };

  const resetPasswordForEmail = async (email: string) => {
    if (!isSupabaseConfigured()) {
      return { error: new Error('Supabase project connection is not yet configured.') };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/account?view=security`,
    });
    return { error };
  };

  const updatePassword = async (newPassword: string) => {
    if (!isSupabaseConfigured()) {
      return { error: new Error('Supabase project connection is not yet configured.') };
    }
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    return { error };
  };

  const addAddress = async (address: Omit<CustomerAddress, 'id' | 'userId'>): Promise<CustomerAddress | null> => {
    if (!user || !isSupabaseConfigured()) return null;
    try {
      if (address.isDefault) {
        const { error: resetError } = await supabase
          .from('customer_addresses')
          .update({ is_default: false })
          .eq('user_id', user.id);
        if (resetError) throw resetError;
      }

      const { data, error } = await supabase
        .from('customer_addresses')
        .insert({
          user_id: user.id,
          full_name: address.fullName,
          phone_number: address.phoneNumber,
          address_line: address.addressLine,
          city_zone: address.cityZone,
          postal_code: address.postalCode,
          special_notes: address.specialNotes,
          is_default: address.isDefault,
        })
        .select()
        .single();

      if (error || !data) throw error || new Error('Failed to save address.');

      const created: CustomerAddress = {
        id: data.id,
        userId: data.user_id,
        fullName: data.full_name,
        phoneNumber: data.phone_number,
        addressLine: data.address_line,
        cityZone: data.city_zone,
        postalCode: data.postal_code,
        specialNotes: data.special_notes,
        isDefault: data.is_default,
      };

      setAddresses((prev) => (address.isDefault ? [created, ...prev.map((a) => ({ ...a, isDefault: false }))] : [...prev, created]));
      return created;
    } catch (err) {
      console.error('Error adding address:', err);
      throw err;
    }
  };

  const updateAddress = async (id: string, address: Partial<CustomerAddress>): Promise<CustomerAddress | null> => {
    if (!user || !isSupabaseConfigured()) return null;
    try {
      if (address.isDefault) {
        const { error: resetError } = await supabase
          .from('customer_addresses')
          .update({ is_default: false })
          .eq('user_id', user.id);
        if (resetError) throw resetError;
      }

      const updatePayload: Record<string, any> = {};
      if (address.fullName !== undefined) updatePayload.full_name = address.fullName;
      if (address.phoneNumber !== undefined) updatePayload.phone_number = address.phoneNumber;
      if (address.addressLine !== undefined) updatePayload.address_line = address.addressLine;
      if (address.cityZone !== undefined) updatePayload.city_zone = address.cityZone;
      if (address.postalCode !== undefined) updatePayload.postal_code = address.postalCode;
      if (address.specialNotes !== undefined) updatePayload.special_notes = address.specialNotes;
      if (address.isDefault !== undefined) updatePayload.is_default = address.isDefault;

      const { data, error } = await supabase
        .from('customer_addresses')
        .update(updatePayload)
        .eq('id', id)
        .eq('user_id', user.id)
        .select()
        .single();

      if (error || !data) throw error || new Error('Failed to update address.');

      const updated: CustomerAddress = {
        id: data.id,
        userId: data.user_id,
        fullName: data.full_name,
        phoneNumber: data.phone_number,
        addressLine: data.address_line,
        cityZone: data.city_zone,
        postalCode: data.postal_code,
        specialNotes: data.special_notes,
        isDefault: data.is_default,
      };

      setAddresses((prev) =>
        prev.map((a) => {
          if (a.id === id) return updated;
          if (address.isDefault) return { ...a, isDefault: false };
          return a;
        })
      );
      return updated;
    } catch (err) {
      console.error('Error updating address:', err);
      throw err;
    }
  };

  const deleteAddress = async (id: string) => {
    if (!user || !isSupabaseConfigured()) return;
    try {
      const { error } = await supabase
        .from('customer_addresses')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) throw error;
      setAddresses((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      console.error('Error deleting address:', err);
      throw err;
    }
  };

  const updateProfile = async (updates: Partial<CustomerProfile>) => {
    if (!user || !isSupabaseConfigured()) return;
    try {
      const payload: Record<string, any> = {
        id: user.id,
        email: profile?.email || user.email || '',
        updated_at: new Date().toISOString(),
      };
      if (updates.fullName !== undefined) payload.full_name = updates.fullName;
      if (updates.phone !== undefined) payload.phone = updates.phone;
      if (updates.defaultCityZone !== undefined) payload.default_city_zone = updates.defaultCityZone;
      if (updates.defaultAddress !== undefined) payload.default_address = updates.defaultAddress;

      const { error } = await supabase
        .from('customer_profiles')
        .upsert(payload, { onConflict: 'id' });

      if (error) throw error;

      setProfile((prev) => ({
        id: user.id,
        email: prev?.email || user.email || '',
        fullName: prev?.fullName || '',
        phone: prev?.phone || '',
        defaultCityZone: prev?.defaultCityZone,
        defaultAddress: prev?.defaultAddress,
        ...updates,
      }));
    } catch (err) {
      console.error('Error updating profile:', err);
      throw err;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        addresses,
        loading,
        isConfigured: isSupabaseConfigured(),
        isEmailVerified,
        guestSessionId,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut,
        resendVerificationEmail,
        resetPasswordForEmail,
        updatePassword,
        fetchAddresses,
        addAddress,
        updateAddress,
        deleteAddress,
        updateProfile,
        isAuthModalOpen,
        authModalView,
        authReturnTo,
        openAuthModal,
        closeAuthModal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useCustomerAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useCustomerAuth must be used within an AuthProvider');
  }
  return ctx;
}
