// Каталог покупателя: раздел, поиск, цена, бренд и порядок. Все числа берутся из базы.
import { supabase } from './supabase.js';
import { $$, empty, esc, param } from './ui.js';
import { fillCard, productGrids } from './data.js';

export const CATS = { phones: 'phones', smartphones: 'phones', 'cat-phones': 'phones', appliances: 'appliances', 'cat-home': 'appliances', tv: 'tv', 'cat-tv': 'tv', computers: 'computers', laptops: 'computers', 'cat-laptops': 'computers', furniture: 'furniture', beauty: 'beauty', 'cat-beauty': 'beauty', kids: 'kids', sport: 'sport', 'cat-sport': 'sport', auto: 'auto', pharmacy: 'other' };
const word = (n) => { const a = n % 10, b = n % 100; return `${n} ${a === 1 && b !== 11 ? 'товар' : a > 1 && a < 5 && (b < 12 || b > 14) ? 'товара' : 'товаров'}`; };
const cost = (p) => Math.min(...(p.offers ?? []).map((o) => o.price), Infinity);
const SORT = [['Популярные', (a, b) => (b.reviews_count || 0) - (a.reviews_count || 0)], ['Сначала дешёвые', (a, b) => cost(a) - cost(b)], ['Сначала дорогие', (a, b) => cost(b) - cost(a)], ['Высокий рейтинг', (a, b) => (b.rating || 0) - (a.rating || 0)]];
const ON = 'shrink-0 px-gutter-md py-gutter-xs rounded-full bg-gradient-to-r from-primary to-secondary text-on-primary font-label text-label-md', OFF = 'shrink-0 px-gutter-md py-gutter-xs rounded-full bg-surface-container-low text-on-surface font-body text-body-sm hover:bg-surface-container';
const FIELD = 'w-full rounded border border-outline bg-surface-container-lowest px-gutter-sm py-gutter-xs font-body text-body-sm tabular-nums';

export async function hydrateCatalog(root) {
  const cat = param('cat') || '', q = (param('q') || '').trim(), s = { sort: 0, brand: new Set(), min: 0, max: 0 };
  const h1 = root.querySelector('h1'), num = h1?.nextElementSibling, grid = productGrids(root)[0], tpl = grid?.children[0], find = root.querySelector('header input[type="search"]');
  if (!grid || !h1) return;
  if (find) { find.value = q; find.placeholder = 'Поиск товара в Своём магазине'; }
  h1.textContent = q ? `Поиск: ${q}` : 'Все товары'; if (num) num.textContent = ''; grid.replaceChildren();
  const crumb = root.querySelector('nav[aria-label="Хлебные крошки"] span:last-child'), draw1 = () => { if (crumb) crumb.textContent = h1.textContent; };
  const [{ data: cs }, { data, error }] = await Promise.all([supabase.from('categories').select('id,slug,name'), supabase.from('products').select('id,name,brand,sku,category_id,image,rating,reviews_count,offers(price,old_price)').order('created_at')]);
  const c = (cs ?? []).find((x) => x.slug === cat); if (c && !q) h1.textContent = c.name; draw1();
  $$(root, 'nav a, header a').filter((a) => CATS[(a.getAttribute('href') || '').slice(1)]).forEach((a) => { const me = CATS[a.getAttribute('href').slice(1)] === cat && !!cat; a.style.cssText = me ? 'color:var(--color-primary,#d7263d);border-bottom:2px solid currentColor' : 'color:inherit;border-bottom:0'; });
  if (error) return grid.replaceChildren(empty('Нет связи с сервером. Повторите позже.'));
  const low = q.toLowerCase().split(/\s+/).filter(Boolean), all = (data ?? []).filter((p) => (!c || q || p.category_id === c.id) && low.every((w) => `${p.name} ${p.brand ?? ''} ${p.sku ?? ''}`.toLowerCase().includes(w)));
  const show = () => {
    const l = all.filter((p) => (!s.brand.size || s.brand.has(p.brand)) && (!s.min || cost(p) >= s.min) && (!s.max || cost(p) <= s.max)).sort(SORT[s.sort][1]);
    if (num) num.textContent = word(l.length);
    grid.replaceChildren(...(l.length ? l.map((p) => fillCard(tpl.cloneNode(true), p)) : [empty(all.length ? 'По этим условиям товаров нет' : q ? 'Ничего не найдено' : (data ?? []).length ? 'В этом разделе товаров пока нет' : 'Товаров пока нет. Скоро они появятся')]));
  };
  // порядок: кнопки на компьютере, лента на телефоне
  const side = root.querySelector('aside'), desk = $$(root, 'button').find((b) => b.textContent.trim() === 'Популярные')?.parentElement, strip = desk ?? $$(root, 'button').find((b) => /Фильтры/.test(b.textContent))?.parentElement;
  const chips = SORT.map(([n], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.onclick = () => { s.sort = i; paint(); show(); }; return b; }), paint = () => chips.forEach((b, i) => { b.className = i === s.sort ? ON : OFF; });
  if (strip) { strip.replaceChildren(...(desk ? [desk.firstElementChild] : []), ...chips); paint(); }
  // цена и бренд: только те бренды, которые есть в этом разделе
  if (side) {
    const count = new Map(); all.forEach((p) => p.brand && count.set(p.brand, (count.get(p.brand) || 0) + 1));
    side.innerHTML = `<div class="flex items-center justify-between pb-gutter-sm border-b border-outline-variant"><h2 class="font-title text-title-md text-on-surface">Фильтры</h2><button type="button" data-reset class="font-label text-label-md text-secondary hover:underline">Сбросить</button></div>
      <div class="flex flex-col gap-gutter-sm"><h3 class="font-label text-label-lg text-on-surface">Цена, ₸</h3><div class="grid grid-cols-2 gap-gutter-sm"><input data-min inputmode="numeric" placeholder="от" class="${FIELD}"><input data-max inputmode="numeric" placeholder="до" class="${FIELD}"></div></div>
      ${count.size ? `<div class="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-outline-variant"><h3 class="font-label text-label-lg text-on-surface">Бренд</h3>${[...count].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([n, k]) => `<label class="flex items-center justify-between font-body text-body-md text-on-surface cursor-pointer"><span class="flex items-center gap-gutter-sm"><input type="checkbox" value="${esc(n)}" class="rounded border-outline text-primary focus:ring-secondary"><span>${esc(n)}</span></span><span class="text-body-sm text-on-surface-variant tabular-nums">${k}</span></label>`).join('')}</div>` : ''}`;
    const val = (k) => Number(side.querySelector(k).value.replace(/\D/g, '')) || 0;
    side.oninput = () => { s.min = val('[data-min]'); s.max = val('[data-max]'); s.brand = new Set($$(side, 'input:checked').map((x) => x.value)); show(); };
    side.querySelector('[data-reset]').onclick = () => { $$(side, 'input').forEach((x) => (x.type === 'checkbox' ? (x.checked = false) : (x.value = ''))); side.oninput(); };
  }
  show();
}

// Поиск в шапке открывает каталог.
const go = (i) => { const v = i?.value.trim(); location.hash = v ? `#/catalog?q=${encodeURIComponent(v)}` : '#/catalog'; };
const own = () => /^#\/?(seller|add-product|storefront)/.test(location.hash);
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !own() && e.target.matches?.('header input[type="search"]')) { e.preventDefault(); go(e.target); } });
document.addEventListener('click', (e) => { const b = e.target.closest('header button'); if (b && !own() && b.textContent.trim() === 'Найти') { e.preventDefault(); go(b.closest('header').querySelector('input[type="search"]')); } });
