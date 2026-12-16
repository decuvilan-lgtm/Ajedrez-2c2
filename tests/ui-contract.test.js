import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');

test('every DOM id used by the application exists in the HTML shell', () => {
  const declared = new Set([...html.matchAll(/\\bid=["']([^"']+)["']/g)].map(match => match[1]));
  const referenced = new Set([...app.matchAll(/\\$\\('([^']+)'\\)/g)].map(match => match[1]));
  const missing = [...referenced].filter(id => !declared.has(id));
  assert.deepEqual(missing, []);
});

test('HTML loads the modular application entry point', () => {
  assert.match(html, /<script type="module" src="\\.\\/src\\/app\\.js"><\\/script>/);
});
