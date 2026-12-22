import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

assert.equal(typeof window, 'undefined', 'Expected window to be undefined in Node');
assert.equal(typeof document, 'undefined', 'Expected document to be undefined in Node');

const distDir = resolve(process.cwd(), 'dist');
const esmPath = resolve(distDir, 'index.es.js');
const cjsPath = resolve(distDir, 'index.cjs');
const cssPath = resolve(distDir, 'style.css');
const dtsPath = resolve(distDir, 'index.d.ts');
const dctsPath = resolve(distDir, 'index.d.cts');

for (const file of [esmPath, cjsPath, cssPath, dtsPath, dctsPath]) {
  assert.ok(existsSync(file), `Missing expected build artifact: ${file}`);
}

const esmSource = readFileSync(esmPath, 'utf8');
const cjsSource = readFileSync(cjsPath, 'utf8');
const cssSource = readFileSync(cssPath, 'utf8');

assert.ok(esmSource.startsWith('"use client";'), 'dist/index.es.js must start with "use client";');
assert.ok(cjsSource.startsWith('"use client";'), 'dist/index.cjs must start with "use client";');

for (const [label, source] of [
  ['dist/index.es.js', esmSource],
  ['dist/index.cjs', cjsSource]
]) {
  assert.ok(
    !source.includes('__SECRET_INTERNALS'),
    `${label} must not bundle react/jsx-runtime internals (__SECRET_INTERNALS)`
  );
  assert.ok(
    !/\.css['"]/.test(source),
    `${label} must not contain runtime CSS imports`
  );
}

assert.ok(cssSource.trim().length > 0, 'dist/style.css must not be empty');
assert.ok(cssSource.includes('--rnlv-'), 'dist/style.css must contain --rnlv- tokens');

const esmModule = await import(pathToFileURL(esmPath).href);
assert.equal(typeof esmModule.NetworkLabPlayer, 'function', 'ESM export NetworkLabPlayer must be a function');
assert.equal(typeof esmModule.parseLabScenario, 'function', 'ESM export parseLabScenario must be a function');

const require = createRequire(import.meta.url);
const cjsModule = require(cjsPath);
assert.equal(typeof cjsModule.NetworkLabPlayer, 'function', 'CJS export NetworkLabPlayer must be a function');
assert.equal(typeof cjsModule.parseLabScenario, 'function', 'CJS export parseLabScenario must be a function');

console.log('Bundle verification passed: ESM/CJS directives, externals, CSS, and SSR imports are valid.');
