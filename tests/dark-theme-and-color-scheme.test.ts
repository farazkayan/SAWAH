import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('SAWAH — Dark Theme & Color Scheme Invariants', () => {
  const rootDir = process.cwd();

  it('verifies ThemeContext exists and provides toggle and persistence interfaces', () => {
    const themeContextPath = path.resolve(rootDir, 'src/context/ThemeContext.tsx');
    assert.strictEqual(fs.existsSync(themeContextPath), true, 'src/context/ThemeContext.tsx must exist');
    const content = fs.readFileSync(themeContextPath, 'utf8');
    assert.match(content, /export type Theme = 'light' \| 'dark'/, 'Defines light and dark themes');
    assert.match(content, /sawah_theme/, 'Persists theme in localStorage key');
    assert.match(content, /classList\.(add|remove)\('dark'\)/, 'Synchronizes dark class on html root');
    assert.match(content, /meta\[name="theme-color"\]/, 'Synchronizes mobile theme-color meta tag');
  });

  it('verifies App.tsx wraps the tree with ThemeProvider', () => {
    const appPath = path.resolve(rootDir, 'src/App.tsx');
    const content = fs.readFileSync(appPath, 'utf8');
    assert.match(content, /<ThemeProvider>/, 'App must be wrapped in ThemeProvider');
    assert.match(content, /<\/ThemeProvider>/, 'App must close ThemeProvider');
  });

  it('verifies Header and Footer expose theme toggle buttons', () => {
    const headerPath = path.resolve(rootDir, 'src/components/layout/Header.tsx');
    const headerContent = fs.readFileSync(headerPath, 'utf8');
    assert.match(headerContent, /toggleTheme/, 'Header must call toggleTheme');
    assert.match(headerContent, /Switch to (light|dark) theme/, 'Header must provide accessible theme aria-label');

    const footerPath = path.resolve(rootDir, 'src/components/layout/Footer.tsx');
    const footerContent = fs.readFileSync(footerPath, 'utf8');
    assert.match(footerContent, /toggleTheme/, 'Footer must call toggleTheme');
  });

  it('verifies index.css defines dark theme rules for surfaces, text, borders, inputs, and inverted buttons', () => {
    const cssPath = path.resolve(rootDir, 'src/index.css');
    const content = fs.readFileSync(cssPath, 'utf8');
    assert.match(content, /html\.dark \{/, 'Must define html.dark rules');
    assert.match(content, /html\.dark body/, 'Must adjust body for dark mode');
    assert.match(content, /html\.dark.*F4F0E8/, 'Must map primary background');
    assert.match(content, /html\.dark.*FAF8F5/, 'Must map card background');
    assert.match(content, /html\.dark.*1F211D/, 'Must map ink typography to light warm text');
    assert.match(content, /html\.dark.*DED8CC/, 'Must map borders and dividers');
    assert.match(content, /html\.dark button.*1F211D/, 'Must invert primary action buttons');
    assert.match(content, /html\.dark input/, 'Must style form inputs in dark mode');
  });

  it('verifies white frame moulding and container preserve studio white lacquer in dark theme', () => {
    const cssPath = path.resolve(rootDir, 'src/index.css');
    const content = fs.readFileSync(cssPath, 'utf8');
    assert.match(content, /frame-moulding-white/, 'Must define frame-moulding-white rule');
    assert.match(content, /html\.dark \.frame-moulding-white/, 'Must protect white moulding in dark mode');
    assert.match(content, /html\.dark \[data-frame-container="white"\]/, 'Must provide white frame shadow on dark canvas');

    const canvasPath = path.resolve(rootDir, 'src/components/custom-frame/FramingStudioCanvas.tsx');
    const canvasContent = fs.readFileSync(canvasPath, 'utf8');
    assert.match(canvasContent, /frame-moulding-white/, 'FramingStudioCanvas must use frame-moulding-white class');
    assert.match(canvasContent, /data-frame-container=\{frameFinish\}/, 'FramingStudioCanvas must attach data-frame-container');
    assert.match(canvasContent, /data-frame-moulding=\{frameFinish\}/, 'FramingStudioCanvas must attach data-frame-moulding');
  });

  it('verifies soft muted sage #D8DECF secondary light surface token and dark-mode preservation', () => {
    const cssPath = path.resolve(rootDir, 'src/index.css');
    const content = fs.readFileSync(cssPath, 'utf8');
    assert.match(content, /--color-sage:\s*#D8DECF;/i, 'Must define --color-sage: #D8DECF token');
    assert.match(content, /html\.dark \.bg-sage/, 'Must override .bg-sage in html.dark so dark theme stays unaltered');
    assert.match(content, /html\.dark \.bg-sage\\\/70/, 'Must override .bg-sage/70 in html.dark');
    assert.match(content, /html\.dark \.bg-sage\\\/50/, 'Must override .bg-sage/50 in html.dark');
  });
});

