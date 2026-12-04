import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

describe('SAWAH Agentic Browsing Remediation (llms.txt & ARD v0.91)', () => {
  describe('1. public/llms.txt', () => {
    const llmsPath = path.resolve(ROOT, 'public/llms.txt');
    const content = fs.readFileSync(llmsPath, 'utf-8');

    it('exists, exceeds 50 characters, starts with an H1 heading, and is plain Markdown (not HTML)', () => {
      assert.ok(content.trim().length > 50, 'llms.txt must exceed 50 characters');
      assert.match(content, /^# SAWAH\b/m, 'llms.txt must contain an H1 heading (# SAWAH)');
      assert.equal(/<!doctype html>/i.test(content), false, 'llms.txt must not contain HTML fallback');
    });

    it('covers all required SAWAH informational sections without hardcoding mutable prices', () => {
      for (const heading of [
        '## About SAWAH',
        '## Products and Frame Customization',
        '## Materials and Product Characteristics',
        '## Ordering Process',
        '## Delivery and Payment',
        '## Customer Support and Contact',
        '## Frequently Asked Questions',
      ]) {
        assert.ok(content.includes(heading), `Expected section "${heading}" in public/llms.txt`);
      }

      assert.equal(
        content.includes('৳'),
        false,
        'llms.txt should avoid hardcoding mutable prices/fees and link to authoritative pages instead'
      );
    });

    it('contains valid Markdown links pointing exclusively to real SAWAH routes or verified official channels', () => {
      const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
      const links = [...content.matchAll(linkRegex)].map((m) => ({
        label: m[1],
        href: m[2],
      }));

      assert.ok(links.length >= 8, `Expected multiple descriptive Markdown links, found ${links.length}`);

      const allowedInternalPaths = new Set([
        '/',
        '/about',
        '/shop',
        '/collections',
        '/custom-frame',
        '/framing-guide',
        '/guides',
        '/guides/photo-frame-gift-ideas-dhaka',
        '/guides/how-to-build-a-gallery-wall',
        '/guides/acrylic-vs-glass-picture-frames',
        '/delivery',
        '/contact',
        '/faq',
        '/sitemap.xml',
      ]);

      const allowedExternalPrefixes = [
        'https://wa.me/8801643945890',
        'mailto:inquiries@sawahframes.com',
        'https://www.instagram.com/sawah.bd/',
        'https://www.facebook.com/profile.php?id=61590185577800',
      ];

      for (const { label, href } of links) {
        assert.ok(label.trim().length > 0, 'Markdown link label must be non-empty');
        if (href.startsWith('https://sawah.farazkh.dev')) {
          const url = new URL(href);
          assert.ok(
            allowedInternalPaths.has(url.pathname),
            `Unexpected internal route in llms.txt: ${url.pathname}`
          );
        } else {
          assert.ok(
            allowedExternalPrefixes.includes(href),
            `Unexpected external link in llms.txt: ${href}`
          );
        }
      }
    });
  });

  describe('2. ARD v0.91 Manifests & HTML Discovery Link', () => {
    it('publishes valid empty JSON ARD manifests at /.well-known/ard.json (ARD v0.91) and /.well-known/ai-catalog.json (LH 13.5 legacy-compatible)', () => {
      const ardRaw = fs.readFileSync(path.resolve(ROOT, 'public/.well-known/ard.json'), 'utf-8');
      const legacyRaw = fs.readFileSync(
        path.resolve(ROOT, 'public/.well-known/ai-catalog.json'),
        'utf-8'
      );

      const ardParsed = JSON.parse(ardRaw);
      const legacyParsed = JSON.parse(legacyRaw);

      assert.ok(ardParsed && typeof ardParsed === 'object' && !Array.isArray(ardParsed));
      assert.ok(Array.isArray(ardParsed.entries), 'ard.json must contain an entries array');
      assert.deepEqual(ardParsed, { entries: [] });

      assert.ok(legacyParsed && typeof legacyParsed === 'object' && !Array.isArray(legacyParsed));
      assert.ok(Array.isArray(legacyParsed.entries), 'ai-catalog.json must contain an entries array');
      assert.deepEqual(legacyParsed, { specVersion: '1.0', entries: [] });
    });

    it('declares <link rel="ard" href="/.well-known/ard.json" /> in index.html', () => {
      const html = fs.readFileSync(path.resolve(ROOT, 'index.html'), 'utf-8');
      assert.match(
        html,
        /<link\s+rel="ard"\s+href="\/\.well-known\/ard\.json"\s*\/?>/i,
        'index.html must declare rel="ard" pointing to /.well-known/ard.json'
      );
    });

    it('configures explicit plain-text and JSON Content-Type headers in public/_headers', () => {
      const headers = fs.readFileSync(path.resolve(ROOT, 'public/_headers'), 'utf-8');
      assert.ok(headers.includes('/llms.txt'));
      assert.ok(headers.includes('Content-Type: text/plain; charset=utf-8'));
      assert.ok(headers.includes('/.well-known/ard.json'));
      assert.ok(headers.includes('/.well-known/ai-catalog.json'));
      assert.ok(headers.includes('Content-Type: application/json; charset=utf-8'));
    });
  });
});
