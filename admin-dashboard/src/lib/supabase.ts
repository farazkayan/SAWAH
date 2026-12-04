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

const rawUrl = (import.meta.env?.VITE_SUPABASE_URL || '').trim();
const rawKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = (): boolean => {
  return (
    isValidHttpUrl(rawUrl) &&
    Boolean(rawKey) &&
    !rawKey.includes('placeholder') &&
    !rawKey.includes('your-supabase-anon-key')
  );
};

export const resolvedUrl = isValidHttpUrl(rawUrl) ? rawUrl : DEFAULT_SUPABASE_URL;
export const resolvedKey = isSupabaseConfigured() ? rawKey : DEFAULT_ANON_KEY;

export const supabase: SupabaseClient = createClient(
  resolvedUrl,
  resolvedKey,
  {
    auth: {
      storageKey: 'sawah-admin-auth-token',
      autoRefreshToken: isSupabaseConfigured(),
      persistSession: true,
      detectSessionInUrl: isSupabaseConfigured(),
    },
  }
);

export async function waitForAuth() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user || null;
}
