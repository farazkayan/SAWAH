import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

describe('SAWAH — Favicon & Google Search Site Icon Audit & Verification', () => {
  const rootDir = process.cwd();
  const publicDir = path.resolve(rootDir, 'public');

  describe('1. Static Favicon Assets Existence & Format', () => {
    it('verifies public/favicon.ico exists and has valid ICO header bytes', () => {
      const icoPath = path.resolve(publicDir, 'favicon.ico');
      assert.strictEqual(fs.existsSync(icoPath), true, 'public/favicon.ico must exist');
      const buffer = fs.readFileSync(icoPath);
      assert.ok(buffer.length > 1000, 'favicon.ico should be a non-empty binary file');
      // ICO header check: 0x00 0x00 0x01 0x00 (type 1 for icon)
      assert.strictEqual(buffer.readUInt16LE(0), 0, 'ICO reserved word must be 0');
      assert.strictEqual(buffer.readUInt16LE(2), 1, 'ICO image type must be 1 (icon)');
      const imageCount = buffer.readUInt16LE(4);
      assert.ok(imageCount >= 1, 'favicon.ico must contain at least one icon');
    });

    it('verifies public/favicon-48.png exists, is valid PNG, and exactly 48x48 square (Google Search 48px multiple)', () => {
      const pngPath = path.resolve(publicDir, 'favicon-48.png');
      assert.strictEqual(fs.existsSync(pngPath), true, 'public/favicon-48.png must exist');
      const buffer = fs.readFileSync(pngPath);
      // PNG magic bytes: 0x89 0x50 0x4E 0x47 0x0D 0x0A 0x1A 0x0A
      assert.strictEqual(buffer[0], 0x89);
      assert.strictEqual(buffer[1], 0x50);
      assert.strictEqual(buffer[2], 0x4e);
      assert.strictEqual(buffer[3], 0x47);
      // IHDR chunk starts at byte 12 (length 4 bytes, 'IHDR' 4 bytes, then width 4 bytes, height 4 bytes)
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);
      assert.strictEqual(width, 48, 'favicon-48 width must be 48');
      assert.strictEqual(height, 48, 'favicon-48 height must be 48');
    });

    it('verifies public/favicon-192.png exists, is valid PNG, and exactly 192x192 square', () => {
      const pngPath = path.resolve(publicDir, 'favicon-192.png');
      assert.strictEqual(fs.existsSync(pngPath), true, 'public/favicon-192.png must exist');
      const buffer = fs.readFileSync(pngPath);
      assert.strictEqual(buffer[0], 0x89);
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);
      assert.strictEqual(width, 192, 'favicon-192 width must be 192');
      assert.strictEqual(height, 192, 'favicon-192 height must be 192');
    });

    it('verifies public/apple-touch-icon.png exists, is valid PNG, and exactly 180x180 square', () => {
      const applePath = path.resolve(publicDir, 'apple-touch-icon.png');
      assert.strictEqual(fs.existsSync(applePath), true, 'public/apple-touch-icon.png must exist');
      const buffer = fs.readFileSync(applePath);
      assert.strictEqual(buffer[0], 0x89);
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);
      assert.strictEqual(width, 180, 'apple-touch-icon width must be 180');
      assert.strictEqual(height, 180, 'apple-touch-icon height must be 180');
    });

    it('verifies public/favicon.svg exists and contains scalable vector markup', () => {
      const svgPath = path.resolve(publicDir, 'favicon.svg');
      assert.strictEqual(fs.existsSync(svgPath), true, 'public/favicon.svg must exist');
      const content = fs.readFileSync(svgPath, 'utf-8');
      assert.match(content, /<svg[^>]*viewBox="0 0 512 512"/);
      assert.match(content, /fill="#1F211D"/); // Brand Ink background
      assert.match(content, /fill="#F4F0E8"/); // Brand Paper letterform
      assert.match(content, /fill="#F15B3B"/); // Brand Signal terracotta accent
    });

    it('verifies public/site.webmanifest exists and defines icons properly', () => {
      const manifestPath = path.resolve(publicDir, 'site.webmanifest');
      assert.strictEqual(fs.existsSync(manifestPath), true, 'public/site.webmanifest must exist');
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
      assert.strictEqual(manifest.short_name, 'SAWAH');
      assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);
      const sizes = manifest.icons.map((i: any) => i.sizes);
      assert.ok(sizes.includes('192x192'));
      assert.ok(sizes.includes('512x512'));
    });
  });

  describe('2. index.html Favicon Declarations', () => {
    const htmlPath = path.resolve(rootDir, 'index.html');
    const htmlContent = fs.readFileSync(htmlPath, 'utf-8');

    it('does NOT contain obsolete or Google-incompatible inline data: SVG URIs for favicons', () => {
      assert.strictEqual(
        htmlContent.includes('<link rel="icon" href="data:image/svg+xml'),
        false,
        'index.html must not use data:image/svg+xml as a favicon'
      );
    });

    it('declares stable root-relative favicon URLs matching created assets', () => {
      assert.match(htmlContent, /<link rel="icon" type="image\/png" sizes="192x192" href="\/favicon-192\.png"/);
      assert.match(htmlContent, /<link rel="icon" type="image\/png" sizes="48x48" href="\/favicon-48\.png"/);
      assert.match(htmlContent, /<link rel="shortcut icon" href="\/favicon\.ico"/);
      assert.match(htmlContent, /<link rel="apple-touch-icon" sizes="180x180" href="\/apple-touch-icon\.png"/);
      assert.match(htmlContent, /<link rel="icon" type="image\/svg\+xml" href="\/favicon\.svg"/);
      assert.match(htmlContent, /<link rel="manifest" href="\/site\.webmanifest"/);
    });

    it('declares brand theme-color matching brand ink', () => {
      assert.match(htmlContent, /<meta name="theme-color" content="#1F211D"/);
    });
  });

  describe('3. Search Engine Crawlability in robots.txt', () => {
    const robotsPath = path.resolve(rootDir, 'public/robots.txt');
    const robotsContent = fs.readFileSync(robotsPath, 'utf-8');

    it('allows Googlebot and Googlebot-Image to crawl favicon assets', () => {
      assert.match(robotsContent, /User-agent:\s*Googlebot/);
      assert.match(robotsContent, /User-agent:\s*Googlebot-Image/);
      assert.match(robotsContent, /Allow:\s*\/favicon\.ico/);
      assert.match(robotsContent, /Allow:\s*\/favicon\*\.png/);
      assert.match(robotsContent, /Allow:\s*\/apple-touch-icon\.png/);
      assert.match(robotsContent, /Allow:\s*\/favicon\.svg/);
    });
  });

  describe('4. Build Output Integrity', () => {
    it('verifies dist/ contains all favicon assets and compiled html after build', () => {
      const distDir = path.resolve(rootDir, 'dist');
      assert.strictEqual(fs.existsSync(path.resolve(distDir, 'favicon.ico')), true);
      assert.strictEqual(fs.existsSync(path.resolve(distDir, 'favicon-48.png')), true);
      assert.strictEqual(fs.existsSync(path.resolve(distDir, 'favicon-192.png')), true);
      assert.strictEqual(fs.existsSync(path.resolve(distDir, 'apple-touch-icon.png')), true);
      assert.strictEqual(fs.existsSync(path.resolve(distDir, 'favicon.svg')), true);
      assert.strictEqual(fs.existsSync(path.resolve(distDir, 'site.webmanifest')), true);

      const distHtml = fs.readFileSync(path.resolve(distDir, 'index.html'), 'utf-8');
      assert.match(distHtml, /href="\/favicon-192\.png"/);
      assert.match(distHtml, /href="\/favicon-48\.png"/);
      assert.match(distHtml, /href="\/favicon\.ico"/);
    });
  });
});
