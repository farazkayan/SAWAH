import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { SECURITY_HEADERS, applySecurityHeaders } from '../functions/_security-headers';
import { resolveEdgeSeoForRequest, shouldBypassEdgeSeo } from '../functions/_seo-edge';

const read = (file: string) =>
  fs.readFileSync(path.resolve(process.cwd(), file), 'utf8').replace(/\r\n/g, '\n');

const headerBlock = (route: string, file = 'public/_headers'): Record<string, string> => {
  const lines = read(file).split('\n');
  const start = lines.indexOf(route);
  assert.ok(start >= 0, `${file} has no ${route} block`);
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

  it('protect the separate admin site and keep it out of search results', () => {
    const admin = headerBlock('/*', 'admin-dashboard/public/_headers');
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      if (name !== 'Content-Security-Policy') assert.equal(admin[name], value, name);
    }
    assert.match(admin['Content-Security-Policy'], /frame-ancestors 'none'/);
    assert.match(admin['Content-Security-Policy'], /connect-src [^;]*https:\/\/\*\.supabase\.co wss:\/\/\*\.supabase\.co/);
    assert.doesNotMatch(admin['Content-Security-Policy'], /script-src [^;]*('unsafe-inline'|'unsafe-eval')/);
    assert.match(admin['X-Robots-Tag'], /noindex/);
  });
});

describe('The admin dashboard lives only on its own subdomain', () => {
  it('is not built into, routed by or named on the storefront', () => {
    for (const file of ['vite.config.ts', 'src/App.tsx', 'public/_headers', 'public/robots.txt', 'public/sitemap.xml']) {
      assert.doesNotMatch(read(file), /\/admin|admin-dashboard|'\/dashboard'/, file);
    }
  });

  it('returns a real 404 at the old addresses', async () => {
    for (const route of ['/admin-dashboard/', '/admin-dashboard', '/admin-dashboard/index.html', '/admin', '/dashboard']) {
      assert.equal(shouldBypassEdgeSeo(route), false, route);
      const seo = await resolveEdgeSeoForRequest(route, '', {});
      assert.equal(seo.status, 404, route);
      assert.equal(seo.robots, 'noindex, nofollow', route);
    }
  });
});
