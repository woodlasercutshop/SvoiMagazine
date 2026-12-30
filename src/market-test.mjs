// Проверка сервера «Свой магазин» настоящей библиотекой страниц: node market-test.mjs (на копии, данные пробные)
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
const { createClient } = createRequire('/home/claude/svoimagazine/package.json')('@supabase/supabase-js');
const URL_ = 'http://127.0.0.1:9950/SvoiMagazine', q = s => execFileSync('runuser', ['-u', 'postgres', '--', 'psql', '-XqAt', '-d', 'shop_market', '-c', s], { encoding: 'utf8' }).trim();
let bad = 0; const ok = (n, x, more = '') => { if (!x) bad++; console.log(x ? 'ok  ' : 'FAIL', n, x ? '' : JSON.stringify(more)); };
const mk = () => createClient(URL_, 'home', { auth: { persistSession: false } });
const own = mk(), a = mk(), b = mk(), g = mk();
const code = q("select home.owner_code('+77010000001')");
ok('код владельца', /^\d{6}$/.test(code));
let r = await own.auth.verifyOtp({ phone: '+77010000001', token: '000000', type: 'sms' }); ok('неверный код не пускает', r.error);
r = await own.auth.verifyOtp({ phone: '+77010000001', token: code, type: 'sms' }); ok('вход владельца', r.data?.user?.id, r.error);
ok('код работает один раз', (await mk().auth.verifyOtp({ phone: '+77010000001', token: code, type: 'sms' })).error);
const O = (await own.auth.getUser()).data.user; const S = (await own.from('sellers').select('id,name').eq('owner_id', O.id).limit(1).maybeSingle()).data; ok('магазин владельца', S?.name === 'Свой магазин', S);
// вход покупателя: заявка, код из кабинета, вход
const enter = async (c, phone, name) => {
  let e = (await c.auth.signInWithOtp({ phone, options: { data: { full_name: name } } })).error; ok('заявка ' + phone, !e, e?.message);
  const acts = (await own.from('activation_requests').select('*').eq('seller_id', S.id).order('created_at', { ascending: false })).data; ok('владелец видит заявку', acts.some(x => x.phone === phone && x.status === 'new'), acts);
  const k = String(100000 + Math.floor(Math.random() * 900000)), w = await own.from('activation_requests').insert({ seller_id: S.id, phone, code: k, status: 'code_issued', expires_at: new Date().toISOString() }).select().single();
  ok('код выдан, в таблице его нет', w.data?.status === 'code_issued' && w.data.code === null, w);
  e = await c.auth.verifyOtp({ phone, token: k, type: 'sms' }); ok('вход ' + phone, !e.error, e.error?.message); return e.data.user;
};
const A = await enter(a, '+77010000002', 'Покупатель А'), B = await enter(b, '+77010000003', 'Продавец Б');
ok('имя из заявки', (await a.from('profiles').select('full_name,phone').eq('id', A.id).maybeSingle()).data?.full_name === 'Покупатель А');
r = await a.auth.refreshSession(); ok('продление входа', r.data?.session, r.error);
// товар
const cat = (await own.from('categories').select('id,name').order('sort')).data; ok('категории', cat?.length >= 5);
const p = await own.from('products').insert({ name: 'Пробный товар', brand: null, sku: 'T-1', category_id: cat[0].id, description: null }).select('id').single(); ok('товар', p.data?.id, p.error);
r = await own.from('offers').insert({ product_id: p.data.id, seller_id: S.id, price: 12000, old_price: null, stock: 3, installment_months: [12], active: true }); ok('цена', !r.error, r.error);
ok('повторный артикул 23505', (await own.from('products').insert({ name: 'Пробный товар', sku: 'T-1' }).select('id').single()).error?.code === '23505');
r = await g.from('products').select('id,name,image,rating,reviews_count,offers(price,old_price)').order('created_at'); ok('гость видит товар с ценой', r.data?.[0]?.offers?.[0]?.price === 12000, r);
r = await g.from('products').select('id,name,sku,image,rating,reviews_count,offers(id,price,old_price,delivery_label,seller_id,sellers(name,rating))').eq('id', p.data.id).maybeSingle(); ok('карточка товара', r.data?.offers?.[0]?.sellers?.name === 'Свой магазин', r);
r = await g.from('products').select('id,name').ilike('name', '%Пробный%').limit(1); ok('поиск', r.data?.length === 1, r);
// покупатель
ok('в корзину', !(await a.rpc('cart_add', { p_product: p.data.id, p_offer: null })).error); await a.rpc('cart_add', { p_product: p.data.id, p_offer: null });
r = await a.from('cart_items').select('qty,product_id,offer_id,products(id,name,image,offers(id,price,old_price,seller_id,delivery_label,active,sellers(name)))'); ok('корзина', r.data?.[0]?.qty === 2 && r.data[0].products.offers[0].sellers.name, r);
r = await a.rpc('favorite_toggle', { p_product: p.data.id }); ok('избранное', r.data === true, r);
r = await a.from('favorites').select('product_id', { count: 'exact', head: true }); ok('число избранного', r.count === 1, r);
r = await a.from('favorites').select('products(id,name,image,rating,reviews_count,offers(price,old_price))'); ok('список избранного', r.data?.[0]?.products?.name, r);
r = await a.from('compare_items').insert({ user_id: A.id, product_id: p.data.id }); ok('сравнение', !r.error, r);
r = await a.from('compare_items').select('product_id,products(id,name,image,brand,sku,specs,rating,reviews_count,offers(price,delivery_label,seller_id))'); ok('список сравнения', r.data?.[0]?.products?.offers, r);
r = await a.from('addresses').insert({ title: 'Постамат 1', city: 'Алматы', street: 'Абая 1', kind: 'postomat', user_id: A.id, is_default: true }); ok('адрес', !r.error, r);
const ad = (await a.from('addresses').select('*').order('title')).data[0];
r = await a.rpc('create_order_from_cart', { p_address: ad.id, p_payment: 'installment' }); const N = r.data; ok('заказ', N > 1000, r);
ok('остаток уменьшился', (await g.from('offers').select('stock').eq('product_id', p.data.id).maybeSingle()).data?.stock === 1);
r = await a.from('orders').select('id,status,total,payment,created_at,addresses(kind,title,city,street),order_items(id,name,price,qty,products(sku,image),sellers(name))').eq('user_id', A.id).eq('id', N); ok('заказ подробно', r.data?.[0]?.total === 24000 && r.data[0].addresses.title && r.data[0].order_items[0].sellers.name, r);
r = await a.from('installments').select('*,orders!inner(id,user_id,order_items(name,products(image)))').eq('orders.user_id', A.id).order('seq'); ok('рассрочка 12 платежей', r.data?.length === 12 && r.data.reduce((s, x) => s + x.monthly, 0) === 24000, r);
r = await b.from('orders').select('id'); ok('чужой заказ не виден', r.data?.length === 0, r);
r = await b.from('profiles').select('id,phone'); ok('чужие профили не видны', r.data?.length === 1, r);
// продавец
r = await own.from('order_items').select('order_id,name,price,qty,products(image),orders(status,created_at,payment,user_id)').eq('seller_id', S.id).order('order_id', { ascending: false }); ok('заказы продавца', r.data?.[0]?.orders?.user_id === A.id, r);
r = await own.from('profiles').select('id,full_name,phone').in('id', [A.id]); ok('продавец видит покупателя', r.data?.[0]?.phone === '+77010000002', r);
let sh = (await own.from('shipments').select('*').eq('seller_id', S.id)).data[0]; ok('отгрузка создана', sh?.status === 'packing' && sh.dest, sh);
for (const st of ['ready', 'handed']) { r = await own.from('shipments').update({ status: st, ...(st === 'handed' ? { act_no: 'ACT-1' } : {}) }).eq('id', sh.id); ok('отгрузка ' + st, !r.error, r); }
r = await a.from('order_pickups').select('*').eq('order_id', N).limit(1); ok('код выдачи', /^\d{6}$/.test(r.data?.[0]?.code) && r.data[0].until, r);
r = await a.rpc('extend_pickup', { p_order: N }); ok('продление хранения', r.data, r); ok('второй раз нельзя', (await a.rpc('extend_pickup', { p_order: N })).data === null);
r = await own.from('shipments').update({ status: 'delivered' }).in('id', [sh.id]); ok('выдан', !r.error, r);
r = await a.from('orders').select('status').eq('id', N).maybeSingle(); ok('заказ доставлен', r.data?.status === 'delivered', r);
r = await a.from('profiles').select('bonus_balance,installment_limit').eq('id', A.id).maybeSingle(); ok('бонус 5%', r.data?.bonus_balance === 1200, r);
r = await a.from('order_events').select('status,created_at').eq('order_id', N).order('created_at'); ok('журнал заказа', r.data?.map(x => x.status).join() === 'new,shipped,delivered', r);
// финансы
r = await own.rpc('seller_finance', { p_seller: S.id, p_from: '2026-12-01', p_to: '2026-12-31' }); ok('финансы', r.data?.turnover === 24000 && r.data.available === 24000 && Array.isArray(r.data.daily), r);
ok('без IBAN вывода нет', (await own.rpc('request_payout', { p_seller: S.id })).error);
r = await own.from('seller_private').upsert({ seller_id: S.id, bin: '123456789012', iban: 'KZ00AAAA0000000000AA' }, { onConflict: 'seller_id' }); ok('реквизиты', !r.error, r);
r = await own.rpc('request_payout', { p_seller: S.id }); ok('заявка на вывод', r.data === 24000, r); ok('вторая заявка: pending', /pending/.test((await own.rpc('request_payout', { p_seller: S.id })).error?.message || ''));
r = await a.from('seller_private').select('*'); ok('реквизиты скрыты от покупателя', r.data?.length === 0, r);
// возврат
const it = (await a.from('order_items').select('id,order_id,name,price,qty,products(image),sellers(name),orders!inner(created_at,payment,user_id)').eq('orders.user_id', A.id).order('order_id', { ascending: false }).limit(10)).data[0];
r = await a.from('returns').insert({ user_id: A.id, order_item_id: it.id, kind: 'return', reason: 'Не подошёл', comment: null }).select('id').single(); ok('заявка на возврат', r.data?.id, r); const RT = r.data.id;
r = await own.from('returns').select('id,kind,status,reason,comment,seller_comment,created_at,user_id,order_items!inner(name,price,qty,order_id,seller_id,products(image))').eq('order_items.seller_id', S.id).order('created_at', { ascending: false }); ok('возврат у продавца', r.data?.[0]?.order_items?.name, r);
await a.from('returns').update({ status: 'refunded' }).eq('id', RT); ok('покупатель не меняет статус', (await a.from('returns').select('status').eq('id', RT).single()).data.status === 'requested');
r = await own.from('returns').update({ status: 'approved', seller_comment: 'ок' }).eq('id', RT); ok('продавец одобрил', !r.error && (await a.from('returns').select('status').eq('id', RT).single()).data.status === 'approved', r);
ok('отменить одобренный нельзя', (await a.rpc('cancel_return', { p_id: RT })).data === false);
// отзывы
r = await a.from('reviews').insert({ product_id: p.data.id, user_id: A.id, rating: 4, pros: 'да', cons: null, body: 'текст', author_name: 'А.' }); ok('отзыв', !r.error, r);
ok('отзыв скрыт до проверки', (await g.from('reviews').select('*').eq('product_id', p.data.id).eq('status', 'published')).data.length === 0);
r = await own.from('reviews').select('*,products!inner(name,image,offers!inner(seller_id))').eq('products.offers.seller_id', S.id).order('created_at', { ascending: false }); ok('отзыв у продавца', r.data?.length === 1, r);
await own.from('reviews').update({ seller_reply: 'спасибо', replied_at: new Date().toISOString(), status: 'published' }).eq('id', r.data[0].id); r = await g.from('products').select('rating,reviews_count').eq('id', p.data.id).single(); ok('рейтинг товара', +r.data.rating === 4 && r.data.reviews_count === 1, r);
r = await g.from('reviews').select('rating,pros,cons,body,author_name,created_at,products!inner(name,offers!inner(seller_id))').eq('products.offers.seller_id', S.id).eq('status', 'published'); ok('отзывы магазина', r.data?.length === 1, r);
r = await g.from('offers').select('price,old_price,stock,products(id,name,image,rating,reviews_count,categories(name))').eq('seller_id', S.id); ok('витрина', r.data?.[0]?.products?.categories?.name, r);
// чат, помощь, промокод, доставка, сотрудники, ключи
r = await a.from('support_threads').insert({ user_id: A.id, subject: 'Вопрос' }).select('id').single(); const TH = r.data?.id; r = await a.from('support_messages').insert({ thread_id: TH, author_id: A.id, body: 'Вопрос' }).select().single(); ok('вопрос в поддержку', r.data?.body === 'Вопрос' && r.data.from_agent === false, r);
ok('чужой чат закрыт', (await b.from('support_messages').select('*').eq('thread_id', TH)).data.length === 0);
ok('помощь', (await g.from('faq').select('*').order('sort')).data.length >= 2);
r = await own.from('promos').insert({ seller_id: S.id, kind: 'promo', code: 'WINTER', discount_percent: 10 }); ok('промокод', !r.error, r); r = await g.rpc('store_promos', { p_seller: S.id }); ok('промокод на витрине', r.data?.[0]?.code === 'WINTER', r);
r = await own.from('promos').select('*,products(name,image)').eq('seller_id', S.id).order('ends_at', { ascending: false }); ok('акции', r.data?.length === 1 && r.data[0].products === null, r);
r = await own.rpc('save_delivery', { p_seller: S.id, p_tariffs: { courier: { on: true, base: 1500 } }, p_points: [{ name: 'Склад' }] }); ok('доставка', !r.error && (await g.from('sellers').select('id,name,description,created_at,delivery_tariffs,pickup_points').eq('id', S.id).limit(1)).data[0].delivery_tariffs.courier.base === 1500, r);
r = await own.rpc('add_staff', { p_seller: S.id, p_phone: '77010000003', p_role: 'logistics' }); ok('сотрудник', r.data === 'member', r); r = await own.rpc('add_staff', { p_seller: S.id, p_phone: '77010000004', p_role: 'manager' }); ok('приглашение', r.data === 'invite', r);
r = await b.from('seller_members').select('role,sellers(id,name)').eq('user_id', B.id).limit(1); ok('роль сотрудника', r.data?.[0]?.role === 'logistics' && r.data[0].sellers.name, r);
r = await own.from('seller_members').select('role,user_id,profiles(full_name,phone)').eq('seller_id', S.id); ok('список сотрудников', r.data?.[0]?.profiles?.phone === '+77010000003', r);
r = await b.from('offers').update({ price: 1 }).eq('product_id', p.data.id); ok('сборщик не меняет цену', q('select price from public.offers') === '12000', r);
r = await own.from('api_keys').insert({ seller_id: S.id, label: 'production', key_hash: 'x', last4: '1234' }); ok('ключ', !r.error, r); r = await own.from('webhooks').upsert({ seller_id: S.id, url: 'https://example.kz/x', events: ['order.created'] }, { onConflict: 'seller_id' }); ok('вебхук', !r.error, r);
r = await a.rpc('order_gift_card', { p_nominal: 50000, p_name: 'Имя', p_phone: '+7 701 000 00 09', p_message: '', p_send: null }); ok('подарочная карта', r.data, r);
// безопасность
r = await a.from('profiles').update({ bonus_balance: 999999 }).eq('id', A.id); ok('бонусы нельзя дописать', r.error, r);
r = await a.from('sellers').insert({ owner_id: A.id, name: 'Чужой магазин' }); ok('свой магазин создан', !r.error, r); const S2 = (await a.from('sellers').select('id').eq('owner_id', A.id).single()).data;
r = await a.from('activation_requests').insert({ seller_id: S2.id, phone: '+77010000001', code: '111111', status: 'code_issued' }).select().single(); ok('другой магазин не выдаёт коды входа', r.error, r);
await own.rpc('add_staff', { p_seller: S.id, p_phone: '77010000003', p_role: 'manager' }); r = await b.from('activation_requests').insert({ seller_id: S.id, phone: '+77010000001', code: '111111', status: 'code_issued' }).select().single(); ok('менеджер не выдаёт код владельца', r.error, r);
r = await a.from('offers').insert({ product_id: p.data.id, seller_id: S.id, price: 1, stock: 1 }); ok('чужая цена закрыта', r.error, r);
r = await g.from('orders').select('id'); ok('гость не видит заказы', r.error, r); r = await g.from('sellers').select('*'); ok('гость не видит телефон продавца', r.error, r);
r = await g.rpc('seller_finance', { p_seller: S.id, p_from: '2026-12-01', p_to: '2026-12-31' }); ok('гость без финансов', r.error, r);
r = await a.rpc('cart_add', { p_product: p.data.id }); await a.rpc('cart_add', { p_product: p.data.id }); r = await a.rpc('create_order_from_cart', { p_address: null, p_payment: 'card' }); ok('нет остатка: заказа нет', r.error && q('select count(*) from public.orders') === '1', r);
console.log(q('select home.watch_market()').slice(0, 400)); console.log(bad ? `ОШИБОК: ${bad}` : 'ВСЁ ВЕРНО'); process.exit(bad ? 1 : 0);
