import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const notice = `/*! uxgauges ${version} | MIT License | Copyright (c) 2026 Layerbench | pixel metrics after Aalto Interface Metrics (MIT, Copyright (c) Aalto University) */`;

// The pixel metrics are Rust compiled to WebAssembly (pixels/). Needs cargo with the wasm32-unknown-unknown target
// and wasm-bindgen-cli matching the wasm-bindgen crate.
const env = { ...process.env, PATH: ['/opt/homebrew/opt/rustup/bin', `${homedir()}/.cargo/bin`, process.env.PATH].join(':') };
execFileSync('cargo', ['build', '--release', '--target', 'wasm32-unknown-unknown', '--quiet'], { cwd: 'pixels', env, stdio: 'inherit' });
execFileSync('wasm-bindgen', ['--target', 'web', '--out-dir', 'src/gen-pixels', '--out-name', 'pixels', 'pixels/target/wasm32-unknown-unknown/release/uxgauges_pixels.wasm'], { env, stdio: 'inherit' });
mkdirSync('dist', { recursive: true });
copyFileSync('src/gen-pixels/pixels_bg.wasm', 'dist/pixels_bg.wasm');

const node = { bundle: true, platform: 'node', format: 'esm', target: 'node20', external: ['puppeteer-core', 'axe-core', '@anthropic-ai/sdk', 'zod'], logLevel: 'warning' };
await Promise.all([
  build({ bundle: true, entryPoints: ['src/page.ts'], outfile: 'dist/page.js', format: 'iife', target: 'chrome116', minify: true, banner: { js: notice }, logLevel: 'warning' }),
  build({ ...node, entryPoints: ['src/index.ts'], outfile: 'dist/index.mjs' }),
  build({ bundle: true, entryPoints: ['src/report.ts'], outfile: 'dist/report.mjs', platform: 'neutral', format: 'esm', target: 'es2022', logLevel: 'warning' }),
  build({ bundle: true, entryPoints: ['src/robots.ts'], outfile: 'dist/robots.mjs', platform: 'neutral', format: 'esm', target: 'es2022', logLevel: 'warning' }),
  build({ bundle: true, entryPoints: ['src/pixels-web.ts'], outfile: 'dist/pixels.mjs', platform: 'browser', format: 'esm', target: 'chrome116', banner: { js: notice }, logLevel: 'warning' }),
  build({ ...node, entryPoints: ['src/cli.ts'], outfile: 'dist/cli.mjs', banner: { js: '#!/usr/bin/env node' } }),
]);
if (!existsSync('dist/pixels_bg.wasm')) throw new Error('the pixel module was not built');
