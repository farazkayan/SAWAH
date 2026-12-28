/**
 * Unguessable key for one checkout attempt. The server returns the existing order when a key
 * repeats, so the key must not be predictable.
 */
export function createRequestKey(prefix: string): string {
  const webCrypto = globalThis.crypto;
  if (typeof webCrypto?.randomUUID === 'function') {
    return `${prefix}_${webCrypto.randomUUID()}`;
  }
  // randomUUID needs a secure context; getRandomValues works everywhere
  const bytes = webCrypto.getRandomValues(new Uint8Array(16));
  return `${prefix}_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}
