/**
 * Guest photo-upload session, kept for this tab only. Small on purpose: AuthContext imports it, so it
 * must not pull the image pipeline into the first page load.
 */
const TOKEN_KEY = 'sawah_upload_session_token';
const EXPIRY_KEY = 'sawah_upload_session_expires';
const RENEW_EARLY_MS = 60_000; // an upload must never start on a token about to expire
const DEFAULT_LIFETIME_MS = 55 * 60_000; // the server allows one hour

let cached: { token: string; expiresAt: number } | null = null;

const isFresh = (expiresAt: number) => expiresAt - Date.now() > RENEW_EARLY_MS;

/** Returns the current token, or null when there is none or it is about to expire. */
export function readUploadSession(): string | null {
  if (cached) return isFresh(cached.expiresAt) ? cached.token : null;
  try {
    const token = sessionStorage.getItem(TOKEN_KEY);
    const expiresAt = Number(sessionStorage.getItem(EXPIRY_KEY));
    if (token && isFresh(expiresAt)) {
      cached = { token, expiresAt };
      return token;
    }
  } catch {
    // Storage can be blocked in private browsing
  }
  return null;
}

export function saveUploadSession(token: string, expiresAtIso?: string): void {
  const parsed = Date.parse(expiresAtIso ?? '');
  cached = { token, expiresAt: Number.isFinite(parsed) ? parsed : Date.now() + DEFAULT_LIFETIME_MS };
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(EXPIRY_KEY, String(cached.expiresAt));
  } catch {
    // The in-memory copy still works for this visit
  }
}

export function clearUploadSession(): void {
  cached = null;
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(EXPIRY_KEY);
  } catch {
    // Nothing stored
  }
}
