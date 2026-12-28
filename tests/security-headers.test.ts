import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { SECURITY_HEADERS, applySecurityHeaders } from '../functions/_security-headers';

const read = (file: string) =>
  fs.readFileSync(path.resolve(process.cwd(), file), 'utf8').replace(/\r\n/g, '\n');

const headerBlock = (route: string): Record<string, string> => {
  const lines = read('public/_headers').split('\n');
  const start = lines.indexOf(route);
  assert.ok(start >= 0, `public/_headers has no ${route} block`);
  const block: Record<string, string> = {};
  for (const line of lines.slice(start + 1)) {
    if (!line.startsWith('  ')) break;
    const colon = line.indexOf(':');
    block[line.slice(2, colon)] = line.slice(colon + 1).trim();
  }
  return block;
};

describe('Security headers', () => {
  it('are identical on static files and on pages rendered by the middleware', () => {
    assert.deepEqual(headerBlock('/*'), { ...SECURITY_HEADERS });
  });

  it('replace weaker values already on the response', () => {
    const headers = new Headers({ 'X-Frame-Options': 'SAMEORIGIN' });
    applySecurityHeaders(headers);
    assert.equal(headers.get('X-Frame-Options'), 'DENY');
    assert.equal(headers.get('Content-Security-Policy'), SECURITY_HEADERS['Content-Security-Policy']);
  });

  it('allow no inline script, and none exists in either page', () => {
    const scriptSrc = SECURITY_HEADERS['Content-Security-Policy'].match(/script-src ([^;]+)/)?.[1] ?? '';
    assert.doesNotMatch(scriptSrc, /unsafe-inline|'unsafe-eval'/);

    for (const file of ['index.html', 'admin-dashboard/index.html']) {
      for (const [tag, body] of [...read(file).matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/g)].map((m) => [m[1], m[2]])) {
        const runs = !/type="application\/(ld\+)?json"/.test(tag);
        assert.ok(!runs || body.trim() === '', `${file} has an inline script the policy would block: ${tag}`);
      }
    }
  });

  it('allow every origin the storefront page itself links to', () => {
    const csp = SECURITY_HEADERS['Content-Security-Policy'];
    assert.ok(read('index.html').includes('https://fonts.googleapis.com'));
    assert.match(csp, /style-src [^;]*https:\/\/fonts\.googleapis\.com/);
    assert.match(csp, /font-src [^;]*https:\/\/fonts\.gstatic\.com/);
    assert.match(csp, /connect-src [^;]*https:\/\/\*\.supabase\.co wss:\/\/\*\.supabase\.co/);
  });

  it('keep the admin dashboard out of caches and search results', () => {
    const adminHeaders = headerBlock('/admin-dashboard/*');
    assert.equal(adminHeaders['Cache-Control'], 'no-store');
    assert.match(adminHeaders['X-Robots-Tag'], /noindex/);
  });
});
