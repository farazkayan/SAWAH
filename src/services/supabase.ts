import { createClient, SupabaseClient } from '@supabase/supabase-js';

const DEFAULT_SUPABASE_URL = 'https://iwfcwwzbijwanxyucwru.supabase.co';
const DEFAULT_ANON_KEY = 'placeholder-anon-key';

function isValidHttpUrl(stringUrl: string): boolean {
  if (!stringUrl || typeof stringUrl !== 'string') return false;
  const trimmed = stringUrl.trim();
  if (
    trimmed.includes('<') ||
    trimmed.includes('>') ||
    trimmed.includes('placeholder') ||
    trimmed.includes('project-id')
  ) {
    return false;
  }
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

const rawUrl = (import.meta.env?.VITE_SUPABASE_URL || (typeof process !== 'undefined' ? process.env?.VITE_SUPABASE_URL : '') || '').trim();
const rawKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY || (typeof process !== 'undefined' ? process.env?.VITE_SUPABASE_ANON_KEY : '') || '').trim();

export const isSupabaseConfigured = (): boolean => {
  return (
    isValidHttpUrl(rawUrl) &&
    Boolean(rawKey) &&
    !rawKey.includes('placeholder') &&
    !rawKey.includes('your-supabase-anon-key')
  );
};

const resolvedUrl = isValidHttpUrl(rawUrl) ? rawUrl : DEFAULT_SUPABASE_URL;
const resolvedKey = isSupabaseConfigured() ? rawKey : DEFAULT_ANON_KEY;

// Safe client that never throws on malformed environment variables
export const supabase: SupabaseClient = createClient(
  resolvedUrl,
  resolvedKey,
  {
    auth: {
      autoRefreshToken: isSupabaseConfigured(),
      persistSession: true,
      detectSessionInUrl: isSupabaseConfigured(),
    },
  }
);

export interface CustomerProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  defaultCityZone?: 'dhaka' | 'outside';
  defaultAddress?: string;
}

export interface CustomerAddress {
  id: string;
  userId: string;
  fullName: string;
  phoneNumber: string;
  addressLine: string;
  cityZone: 'dhaka' | 'outside';
  postalCode?: string;
  specialNotes?: string;
  isDefault: boolean;
}
