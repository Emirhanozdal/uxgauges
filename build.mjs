import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const notice = `/*! layerbench-ux ${version} | MIT License | Copyright (c) 2026 Layerbench | pixel metrics after Aalto Interface Metrics (MIT, Copyright (c) Aalto University) */`;

await Promise.all([
  build({ bundle: true, entryPoints: ['src/page.ts'], outfile: 'dist/page.js', format: 'iife', target: 'chrome116', minify: true, banner: { js: notice }, logLevel: 'warning' }),
  build({ bundle: true, entryPoints: ['src/index.ts'], outfile: 'dist/index.mjs', platform: 'node', format: 'esm', target: 'node20', external: ['puppeteer-core', 'axe-core'], logLevel: 'warning' }),
  build({ bundle: true, entryPoints: ['src/report.ts'], outfile: 'dist/report.mjs', platform: 'neutral', format: 'esm', target: 'es2022', logLevel: 'warning' }),
  build({ bundle: true, entryPoints: ['src/cli.ts'], outfile: 'dist/cli.mjs', platform: 'node', format: 'esm', target: 'node20', external: ['puppeteer-core', 'axe-core'], banner: { js: '#!/usr/bin/env node' }, logLevel: 'warning' }),
]);
