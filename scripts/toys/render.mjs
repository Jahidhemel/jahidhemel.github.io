// Renders the hero toys to public/img/toys/*.webp.
// Usage: node scripts/toys/render.mjs [/path/to/playwright/index.mjs] [name ...]
// Needs a Playwright install; by default it uses the one in the QA suite repo.
import { createServer } from 'vite';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../../public/img/toys');
const pwPath = process.argv[2]?.endsWith('.mjs')
  ? process.argv[2]
  : path.join(process.env.HOME, 'Downloads/shopify-qa-suite-main/node_modules/playwright/index.mjs');
const only = process.argv.slice(2).filter((a) => !a.endsWith('.mjs'));
const { chromium } = await import(pwPath);

fs.mkdirSync(out, { recursive: true });
const server = await createServer({ root: here, logLevel: 'error', server: { port: 5199 } });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('console', (m) => m.type() === 'error' && console.error('page:', m.text()));
await page.goto('http://localhost:5199/');
await page.waitForFunction(() => window.toyNames);
const names = only.length ? only : await page.evaluate(() => window.toyNames);
for (const name of names) {
  const url = await page.evaluate((n) => window.render(n), name);
  const png = Buffer.from(url.split(',')[1], 'base64');
  const trimmed = await sharp(png).trim({ threshold: 1 }).toBuffer();
  await sharp(trimmed).resize({ width: 560, height: 560, fit: 'inside' }).webp({ quality: 88, alphaQuality: 100 }).toFile(path.join(out, `${name}.webp`));
  const meta = await sharp(path.join(out, `${name}.webp`)).metadata();
  console.log(name, `${meta.width}x${meta.height}`);
}
await browser.close();
await server.close();
