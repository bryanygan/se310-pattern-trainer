/**
 * Visual regression snapshots. Builds first (npm run build), then opens dist/index.html over file://
 * in the system Edge/Chrome and saves PNGs to snapshots/out/.
 *
 *   npx tsx scripts/snapshots.ts            # all
 *   npx tsx scripts/snapshots.ts --quick    # 1 seed x 2 sizes
 */
import { chromium, type Browser } from 'playwright';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const quick = process.argv.includes('--quick');
const seeds = quick ? ['s1'] : ['s1', 's2', 's3'];
const sizes = ['medium', 'exam'];
const domains = quick ? ['vehicles'] : ['vehicles', 'restaurant', 'smarthome'];
const out = resolve('snapshots/out');
mkdirSync(out, { recursive: true });
const app = pathToFileURL(resolve('dist/index.html')).href;

async function launch(): Promise<Browser> {
  for (const channel of ['msedge', 'chrome', undefined]) {
    try {
      return await chromium.launch({ channel });
    } catch {
      /* try next */
    }
  }
  throw new Error('No Chromium-based browser found (install Edge/Chrome or run `npx playwright install chromium`).');
}

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1900, height: 1200 } });
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

for (const size of sizes) for (const domain of domains) for (const seed of seeds) {
  const name = `${size}-${domain}-${seed}`;
  await page.goto(`${app}?seed=${seed}&size=${size}&traps=some&domain=${domain}&overlap=1`);
  await page.waitForSelector('[data-class-id]', { timeout: 30_000 });
  await page.screenshot({ path: `${out}/${name}-quiz.png` });
  await page.click('button[data-mode="study"]');
  await page.screenshot({ path: `${out}/${name}-study.png` });
  // full-resolution diagram (scale 1) on its own page, for close inspection
  const { markup, w, h } = await page.$eval('.stage svg', (s) => ({ markup: s.outerHTML, w: Number(s.getAttribute('width')), h: Number(s.getAttribute('height')) }));
  const full = await browser.newPage({ viewport: { width: Math.min(w, 8000), height: Math.min(h, 8000) } });
  await full.setContent(`<body style="margin:0">${markup}</body>`);
  await full.screenshot({ path: `${out}/${name}-full.png` });
  await full.close();
  console.log('ok', name);
}

await page.goto(app);
await page.waitForSelector('[data-class-id]');
await page.click('text=Cheat sheet');
await page.waitForSelector('.card svg', { timeout: 30_000 });
await page.screenshot({ path: `${out}/cheatsheet.png`, fullPage: false });
const cards = await page.$$('.card');
for (const [i, c] of cards.entries()) await c.screenshot({ path: `${out}/card-${String(i + 1).padStart(2, '0')}.png` });
console.log('cards', cards.length);

await browser.close();
if (errors.length) {
  console.error('Console errors:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('no console errors');
