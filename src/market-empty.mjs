// Вид магазина без товаров и экран кода. Старый адрес: страница с другого адреса, база на сервере.
import { createRequire } from 'node:module';
const NM = '/home/claude/w/c/nm/', { chromium: pw } = createRequire(NM)('playwright-core'), C = (await import(NM + 'node_modules/@sparticuz/chromium/build/index.js')).default;
const U = process.argv[2] || 'http://127.0.0.1:9950/SvoiMagazine/', b = await pw.launch({ executablePath: await C.executablePath(), args: ['--no-sandbox', '--disable-gpu'], headless: true });
for (const [n, v] of [['ph', { width: 390, height: 844 }], ['pc', { width: 1280, height: 900 }]]) {
  const p = await (await b.newContext({ viewport: v, locale: 'ru-RU', serviceWorkers: 'block' })).newPage(); p.on('pageerror', e => console.log('ERR', e.message)); const net = new Set(); p.on('response', r => /v1\//.test(r.url()) && net.add(r.status() + ' ' + new URL(r.url()).origin));
  await p.route('**/rest/v1/products*', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'content-range': '*/0' }, body: '[]' }));
  for (const h of ['home', 'catalog']) { await p.goto(U + '#/' + h); await p.waitForTimeout(1800); await p.screenshot({ path: `/tmp/mk/shot/empty-${n}-${h}.png` }); console.log(n, h, (await p.evaluate(() => document.querySelector('#app').innerText)).replace(/\s+/g, ' ').slice(0, 700)); }
  await p.goto(U + '#/login'); await p.waitForTimeout(1500); const t = p.locator('input[type=tel]:visible').first(); if (await t.count()) { await t.fill('7010000077'); await p.locator('#send-code-btn:visible,#m-send-code-btn:visible').first().click(); await p.waitForTimeout(1500); await p.screenshot({ path: `/tmp/mk/shot/empty-${n}-code.png`, fullPage: true }); } else console.log('нет поля телефона', location);
  console.log([...net]);
}
await b.close();
