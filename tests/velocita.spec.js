// Lotto A: pagine leggere e senza salti. Usa i dati veri in sola lettura, senza login.
const { test, expect } = require('@playwright/test');
const PAGINE = ['', 'giochi', 'scacchi', 'catalogo', 'classifica', 'profilo', 'profilo?u=okrim54', 'awards', 'eventi', 'server',
  'livelli', 'ruoli', 'guide', 'staff', 'stato', 'supporta', 'minecraft', 'news-4anni', 'news-candidature', '404'];

for (const p of PAGINE) test(`/${p}: nessun salto, nessun errore, immagini a posto`, async ({ page }) => {
  const errori = [], rotte = [], pesanti = [];
  page.on('pageerror', e => errori.push(String(e)));
  page.on('response', r => {
    const u = r.url();
    if (u.includes('/assets/') && r.status() >= 400) rotte.push(u);
    if (/cdn\.discordapp\.com\/.*avatars\/\d*\/?\w{32}\.png/.test(u) || /assets\/(icon|icon-128)\.png|news\/\w+\.(png|jpg)/.test(u)) pesanti.push(u);
  });
  await page.addInitScript(() => {
    window.cls = 0;
    new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/' + p);
  await page.waitForTimeout(3500);
  expect(errori).toEqual([]);
  expect(rotte).toEqual([]);
  expect(pesanti).toEqual([]);
  expect(await page.evaluate(() => window.cls)).toBeLessThan(0.1);
  await expect(page.locator('.attesa, .attesa-m')).toHaveCount(0);
});

test('il posto riservato al menu è alto come il menu', async ({ page }) => {
  await page.goto('/guide');
  await expect(page.locator('header.nav')).toBeVisible();
  const con = await page.evaluate(() => document.querySelector('main').getBoundingClientRect().top + scrollY);
  await page.route('**/app.js*', r => r.abort());
  await page.goto('/guide');
  const senza = await page.evaluate(() => document.querySelector('main').getBoundingClientRect().top + scrollY);
  expect(Math.abs(con - senza)).toBeLessThan(1);
});

test('avPx: misura e formato degli avatar', async ({ page }) => {
  await page.goto('/guide');
  const h = 'a'.repeat(32), cdn = 'https://cdn.discordapp.com/';
  const casi = {
    [`${cdn}avatars/1/${h}.png?size=256`]: `${cdn}avatars/1/${h}.webp?size=64`,
    [`${cdn}avatars/1/${h}.png`]: `${cdn}avatars/1/${h}.webp?size=64`,
    [`${cdn}guilds/2/users/1/avatars/${h}.png?size=256`]: `${cdn}guilds/2/users/1/avatars/${h}.webp?size=64`,
    [`${cdn}avatars/1/a_${h}.gif?size=256`]: `${cdn}avatars/1/a_${h}.gif?size=64`,
    [`${cdn}embed/avatars/3.png`]: `${cdn}embed/avatars/3.png`,
    'assets/icon-192.webp': 'assets/icon-192.webp',
    '': '',
  };
  for (const [da, a] of Object.entries(casi)) expect(await page.evaluate(u => window.avPx(u, 64), da)).toBe(a);
});

test('copertina "small" mancante: passa alla "medium"', async ({ page }) => {
  await page.route(/\/cover\/small\//, r => r.fulfill({ status: 404 }));
  await page.goto('/classifica');
  const img = page.locator('.rk-row .cv.xs img').first();
  await img.scrollIntoViewIfNeeded();
  await expect(img).toHaveAttribute('src', /\/cover\/medium\//);
});

test('home: il logo nelle card delle news resta quadrato', async ({ page }) => {
  await page.goto('/');
  const img = page.locator('.news .ph img').first();
  await img.scrollIntoViewIfNeeded();
  const r = await img.evaluate(e => [e.offsetWidth, e.offsetHeight]);
  expect(Math.abs(r[0] - r[1])).toBeLessThanOrEqual(1);
});
