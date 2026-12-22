import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

assert.equal(typeof window, 'undefined', 'Expected window to be undefined in Node');
assert.equal(typeof document, 'undefined', 'Expected document to be undefined in Node');

const distDir = resolve(process.cwd(), 'dist');
const esmPath = resolve(distDir, 'index.es.js');
const cjsPath = resolve(distDir, 'index.cjs');
const coreEsmPath = resolve(distDir, 'core.es.js');
const coreCjsPath = resolve(distDir, 'core.cjs');
const cssPath = resolve(distDir, 'style.css');
const dtsPath = resolve(distDir, 'index.d.ts');
const dctsPath = resolve(distDir, 'index.d.cts');
const coreDtsPath = resolve(distDir, 'core.d.ts');
const coreDctsPath = resolve(distDir, 'core.d.cts');

for (const file of [
  esmPath,
  cjsPath,
  coreEsmPath,
  coreCjsPath,
  cssPath,
  dtsPath,
  dctsPath,
  coreDtsPath,
  coreDctsPath
]) {
  assert.ok(existsSync(file), `Missing expected build artifact: ${file}`);
}

const esmSource = readFileSync(esmPath, 'utf8');
const cjsSource = readFileSync(cjsPath, 'utf8');
const coreDtsSource = readFileSync(coreDtsPath, 'utf8');
const coreDctsSource = readFileSync(coreDctsPath, 'utf8');
const cssSource = readFileSync(cssPath, 'utf8');

assert.ok(esmSource.startsWith('"use client";'), 'dist/index.es.js must start with "use client";');
assert.ok(cjsSource.startsWith('"use client";'), 'dist/index.cjs must start with "use client";');

const reactImportPattern =
  /(from\s+['"]react(?:-dom|\/[^'"]*)?['"]|require\(\s*['"]react(?:-dom|\/[^'"]*)?['"]\s*\))/;
const lucideImportPattern =
  /(from\s+['"]lucide-react(?:\/[^'"]*)?['"]|require\(\s*['"]lucide-react(?:\/[^'"]*)?['"]\s*\))/;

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

const distFiles = readdirSync(distDir);
for (const filename of distFiles) {
  const fullPath = resolve(distDir, filename);
  if (!/\.(js|cjs|d\.ts|d\.cts)$/.test(filename)) continue;

  const content = readFileSync(fullPath, 'utf8');
  assert.ok(
    !lucideImportPattern.test(content),
    `dist/${filename} must not import or require lucide-react`
  );

  if (/\.(js|cjs)$/.test(filename) && filename !== 'index.es.js' && filename !== 'index.cjs') {
    assert.ok(
      !content.includes('"use client"') && !content.includes("'use client'"),
      `dist/${filename} must not contain "use client"`
    );
    assert.ok(
      !reactImportPattern.test(content),
      `dist/${filename} must not import or require react`
    );
  }
}

for (const [label, content] of [
  ['dist/core.d.ts', coreDtsSource],
  ['dist/core.d.cts', coreDctsSource]
]) {
  assert.ok(
    !reactImportPattern.test(content),
    `${label} must not reference react`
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

const coreEsm = await import(pathToFileURL(coreEsmPath).href);
const coreCjs = require(coreCjsPath);

const expectedCoreExports = [
  'parseLabScenario',
  'ipMatchesPrefix',
  'evaluateLpmRoute',
  'resolveStepPdu',
  'generatePcapBinary',
  'createPcapBlob',
  'downloadPcapBlob',
  'exportScenarioPcap'
];

const sampleScenarioJson = JSON.stringify({
  id: 'bundle-core-check',
  title: 'Bundle Core Check',
  devices: [{ id: 'r1', name: 'R1', type: 'router', x: 50, y: 50 }],
  links: []
});

for (const [label, mod] of [
  ['core ESM', coreEsm],
  ['core CJS', coreCjs]
]) {
  for (const name of expectedCoreExports) {
    assert.equal(typeof mod[name], 'function', `${label} export ${name} must be a function`);
  }
  assert.equal(mod.NetworkLabPlayer, undefined, `${label} must not export NetworkLabPlayer`);
  const parsed = mod.parseLabScenario(sampleScenarioJson);
  assert.equal(parsed.success, true, `${label} parseLabScenario should parse valid JSON`);
}

console.log('Bundle verification passed: index and /core directives, externals, CSS, and SSR imports are valid.');
