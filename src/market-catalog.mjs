// Каталог: разделы, поиск, цена, бренд, порядок. Товары учебные, подставлены в ответ.
import { createRequire } from 'node:module';
const NM = '/home/claude/w/c/nm/', { chromium: pw } = createRequire(NM)('playwright-core'), C = (await import(NM + 'node_modules/@sparticuz/chromium/build/index.js')).default;
const U = 'http://127.0.0.1:9950/SvoiMagazine/', b = await pw.launch({ executablePath: await C.executablePath(), args: ['--no-sandbox', '--disable-gpu'], headless: true }); let bad = 0; const ok = (n, x, m = '') => { if (!x) bad++; console.log(x ? 'ok ' : 'НЕТ', n, x ? '' : m); };
for (const [n, v] of [['ph', { width: 390, height: 844 }], ['pc', { width: 1280, height: 900 }]]) {
  const p = await (await b.newContext({ viewport: v, serviceWorkers: 'block' })).newPage(); p.on('pageerror', e => { bad++; console.log('ERR', e.message); }); await p.goto(U); await p.waitForTimeout(1200);
  const cs = await p.evaluate(async () => (await fetch('/SvoiMagazine/rest/v1/categories?select=id,slug,name', { headers: { apikey: 'home' } })).json()), id = s => cs.find(x => x.slug === s).id;
  const L = [['Чайник Лето', 'Альфа', 'appliances', 9000, 3], ['Пылесос Зима', 'Бета', 'appliances', 45000, 9], ['Телефон Гром', 'Альфа', 'phones', 70000, 1]].map(([name, brand, c, price, r], i) => ({ id: '00000000-0000-4000-8000-00000000000' + i, name, brand, sku: 'A' + i, category_id: id(c), image: null, rating: 5 - i, reviews_count: r, offers: [{ price, old_price: null }] }));
  await p.route('**/rest/v1/products*', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(L) }));
  const T = () => p.evaluate(() => [...document.querySelectorAll('main h3')].map(x => x.textContent).filter(x => /Лето|Зима|Гром/.test(x))), H = () => p.evaluate(() => { const h = document.querySelector('main h1'); return h.textContent + '|' + h.nextElementSibling.textContent; });
  await p.click('a[href="#phones"]:visible'); await p.waitForTimeout(1000); ok(n + ' раздел', (await H()) === 'Телефоны и гаджеты|1 товар' && (await T()).join() === 'Телефон Гром', (await H()) + (await T()));
  await p.goto(U + '#/catalog'); await p.waitForTimeout(1000); ok(n + ' все, по отзывам', (await H()) === 'Все товары|3 товара' && (await T())[0] === 'Пылесос Зима', (await H()) + (await T()));
  await p.click('button:has-text("Сначала дешёвые")'); ok(n + ' дешёвые', (await T()).join() === 'Чайник Лето,Пылесос Зима,Телефон Гром', String(await T()));
  if (n === 'pc') { await p.check('aside input[value="Альфа"]'); ok('бренд', (await T()).length === 2); await p.fill('aside [data-min]', '10 000'); ok('цена', (await T()).join() === 'Телефон Гром'); await p.click('[data-reset]'); ok('сброс', (await T()).length === 3); }
  await p.fill('header input[type=search]:visible', 'зима'); await p.keyboard.press('Enter'); await p.waitForTimeout(1000); ok(n + ' поиск', (await H()) === 'Поиск: зима|1 товар' && (await T()).join() === 'Пылесос Зима', await H()); await p.screenshot({ path: `/tmp/mk/shot/cat-${n}.png` });
  await p.fill('header input[type=search]:visible', 'ничегонет'); await p.keyboard.press('Enter'); await p.waitForTimeout(1000); ok(n + ' не найдено', (await p.evaluate(() => document.querySelector('main').innerText)).includes('Ничего не найдено'));
}
await b.close(); console.log(bad ? 'ОШИБОК ' + bad : 'ВСЁ ВЕРНО');
