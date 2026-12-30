// Проверка страниц «Свой магазин» в браузере. Данные пробные.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const NM = '/home/claude/w/c/nm/', { chromium: pw } = createRequire(NM)('playwright-core'), C = (await import(NM + 'node_modules/@sparticuz/chromium/build/index.js')).default;
const U = process.env.U || 'http://127.0.0.1:9950/SvoiMagazine/', q = s => execFileSync('runuser', ['-u', 'postgres', '--', 'psql', '-XqAt', '-d', 'shop_market', '-c', s], { encoding: 'utf8' }).trim();
const b = await pw.launch({ executablePath: await C.executablePath(), args: ['--no-sandbox', '--disable-gpu'], headless: true }), OUT = '/tmp/mk/shot'; fs.mkdirSync(OUT, { recursive: true });
const open = async (name, w) => { const c = await b.newContext({ viewport: w ? { width: 1280, height: 900 } : { width: 390, height: 844 }, locale: 'ru-RU' }), p = await c.newPage(); p.err = [];
  await p.route(/fonts\.(googleapis|gstatic)|googleusercontent/, r => r.abort()); p.on('pageerror', e => p.err.push('js ' + e.message)); p.on('response', r => r.status() >= 400 && p.err.push(r.status() + ' ' + r.request().method() + ' ' + r.url().slice(0, 200)));
  p.shot = n => p.screenshot({ path: `${OUT}/${name}-${n}.png` }); p.go = async h => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(900); }; p.txt = async s => (await p.locator(s || '#app').innerText()).replace(/\s+/g, ' ');
  await p.goto(U); await p.waitForTimeout(1500); return p; };
const say = (n, x) => console.log(x ? 'ok  ' : 'FAIL', n);
const o = await open('owner', true); await o.shot('home'); say('главная открылась', /Свой магазин/.test(await o.title()));
// вход владельца
const code = q("select home.owner_code('+77010000001')"); await o.go('/login'); await o.fill('#desktop-phone', '7010000001'); await o.shot('login'); await o.click('#send-code-btn'); await o.waitForTimeout(700); console.log(await o.evaluate(() => document.getElementById('toast')?.innerText), o.err, await o.evaluate(() => document.querySelector('#auth-otp-step').className)); await o.fill('#desktop-otp', code); await o.locator('#auth-otp-step button[type=submit]').click(); await o.waitForTimeout(1500); say('владелец вошёл', /home/.test(await o.evaluate(() => location.hash)));
await o.go('/seller-cabinet'); await o.shot('cabinet'); say('кабинет продавца', /Заявки на активацию/.test(await o.txt()));
// покупатель на телефоне
const m = await open('buyer'); await m.shot('home'); await m.go('/login'); await m.click('[data-m-auth-tab=register]'); await m.fill('#mobile-name', 'Айгуль Проба'); await m.fill('#mobile-phone', '7010000007'); await m.shot('login'); await m.click('#m-send-code-btn'); await m.waitForTimeout(700);
await o.go('/home'); await o.go('/seller-cabinet'); say('заявка видна владельцу', /\+77010000007 • Айгуль Проба/.test(await o.txt()));
await o.locator('text=+77010000007').first().click(); say('номер подставлен', (await o.inputValue('#seller-buyer-phone')) === '+77010000007'); await o.click('#gen-2fa-btn'); await o.waitForTimeout(800); const c2 = (await o.locator('#generated-2fa-code').innerText()).replace(/\D/g, ''); say('код создан', c2.length === 6); await o.shot('code');
await m.fill('#mobile-otp', c2); await m.locator('#m-auth-otp-step button[type=submit]').click(); await m.waitForTimeout(1500); say('покупатель вошёл', /home/.test(await m.evaluate(() => location.hash)));
// новый товар
await o.go('/add-product'); await o.fill('#prod-title', 'Лампа настольная'); await o.fill('#prod-price', '15000'); await o.fill('#prod-stock', '10'); await o.fill('#prod-sku', 'LAMP-' + Date.now()); await o.shot('add'); await o.locator('aside button', { hasText: 'Опубликовать' }).first().click(); await o.waitForTimeout(1500); say('товар в каталоге продавца', /Лампа настольная/.test(await o.txt())); await o.shot('catalog');
await m.go('/catalog'); say('товар в каталоге', /Лампа настольная/.test(await m.txt())); await m.shot('catalog');
const pid = q("select id from public.products where name = 'Лампа настольная' order by created_at desc limit 1"); await m.go('/product?id=' + pid); await m.shot('product'); say('страница товара', /Лампа настольная/.test(await m.txt()));
await m.getByRole('button', { name: 'Выбрать', exact: true }).first().click(); await m.waitForTimeout(900); await m.go('/cart'); await m.shot('cart'); say('корзина', /Лампа настольная/.test(await m.txt()));
await m.locator('button', { hasText: 'Оформить заказ' }).first().click(); await m.waitForTimeout(1500); await m.shot('orders'); say('заказ оформлен', /SM-\d{4}/.test(await m.txt()));
const oid = q('select max(id) from public.orders'); await m.go('/order-detail?id=' + oid); await m.shot('order'); say('детали заказа', (await m.txt()).includes('SM-' + oid));
await o.go('/seller-logistics'); await o.shot('log1'); const card = () => o.locator('#log-list article', { hasText: 'SM-' + oid });
await card().locator('button').first().click(); await o.waitForTimeout(1200); await card().locator('button', { hasText: 'Передать курьеру' }).click(); await o.waitForTimeout(1200); await o.shot('log2'); await card().locator('button', { hasText: 'Выдан покупателю' }).click(); await o.waitForTimeout(1200); await o.shot('log3'); say('заказ выдан', q('select status from public.orders where id = ' + oid) === 'delivered');
for (const s of Object.keys(JSON.parse(fs.readFileSync('/home/claude/svoimagazine/src/screens.json')))) { for (const [n, x] of [['тел', m], ['комп', o]]) { await x.go('/' + s); const t = (await x.txt()).match(/[^.•₸]{0,30}(ТехноДом|iPhone|Samsung|Dyson|Айдар|MacBook|649 990|KZ\d\d|Постамат № \d+|Мега|Dostyk|Достык|•• ?\d{4}|\+7 7\d\d[^.]{0,14})[^.•₸]{0,30}/g); if (t) console.log('  образец', n, s, [...new Set(t)].slice(0, 6)); } }
await m.reload(); await m.waitForTimeout(1500); await m.go('/orders'); say('вход сохраняется', (await m.txt()).includes('SM-' + oid));
console.log('ошибки покупатель', m.err, '\nошибки владелец', o.err); console.log('установка', await m.evaluate(async () => (await navigator.serviceWorker.ready).scope)); await b.close();
