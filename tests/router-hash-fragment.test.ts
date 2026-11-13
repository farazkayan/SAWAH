import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizePathname,
  parseNavigationTarget,
} from '../src/context/RouterContext';

describe('SAWAH — Router Hash Fragment & DPI Guide Link Resolution', () => {
  const rootDir = process.cwd();

  it('normalizes pathnames while stripping query strings and hash fragments', () => {
    assert.strictEqual(normalizePathname('/framing-guide#resolution'), '/framing-guide');
    assert.strictEqual(normalizePathname('/framing-guide/#resolution'), '/framing-guide');
    assert.strictEqual(normalizePathname('/shop/?category=black#grid'), '/shop');
    assert.strictEqual(normalizePathname('/'), '/');
  });

  it('parses path, query, and hash separately in parseNavigationTarget', () => {
    const dpiTarget = parseNavigationTarget('/framing-guide#resolution');
    assert.deepStrictEqual(dpiTarget, {
      path: '/framing-guide',
      queryString: '',
      hash: '#resolution',
      fullUrl: '/framing-guide#resolution',
    });

    const queryHashTarget = parseNavigationTarget('/shop/?q=solar#results');
    assert.deepStrictEqual(queryHashTarget, {
      path: '/shop',
      queryString: '?q=solar',
      hash: '#results',
      fullUrl: '/shop?q=solar#results',
    });
  });

  it('verifies CustomFramePage DPI Guide link target exists on FramingGuidePage', () => {
    const customFrameContent = fs.readFileSync(
      path.resolve(rootDir, 'src/pages/CustomFramePage.tsx'),
      'utf-8'
    );
    const guideContent = fs.readFileSync(
      path.resolve(rootDir, 'src/pages/FramingGuidePage.tsx'),
      'utf-8'
    );
    assert.strictEqual(
      customFrameContent.includes('href="/framing-guide#resolution"'),
      true,
      'CustomFramePage must link to /framing-guide#resolution'
    );
    assert.strictEqual(
      guideContent.includes('id="resolution"'),
      true,
      'FramingGuidePage must define section id="resolution"'
    );
  });
});
