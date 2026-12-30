import { createClient } from '@supabase/supabase-js';

// «home»: база стоит на том же домашнем сервере, что и эта страница.
const url = import.meta.env.VITE_SUPABASE_URL === 'home' ? new URL(import.meta.env.BASE_URL, location.href).href.replace(/\/$/, '') : import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Без ключей приложение работает в «демо-режиме» (макеты без БД)
export const supabase = url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

// Фото товара: картинка уменьшается на устройстве и уходит на сервер. В базе лежит короткий адрес.
export const fileUrl = (p) => `${url}/${p}`;
export async function sendPhoto(file) {
  const pic = await createImageBitmap(file), k = Math.min(1, 1200 / Math.max(pic.width, pic.height)), c = document.createElement('canvas');
  c.width = Math.round(pic.width * k); c.height = Math.round(pic.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(pic, 0, 0, c.width, c.height);
  const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85)), name = `${crypto.randomUUID()}.jpg`, { data } = await supabase.auth.getSession();
  const r = await fetch(`${url}/storage/v1/object/photos/${name}`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${data.session?.access_token}`, 'Content-Type': 'image/jpeg' }, body: b });
  if (!r.ok) throw new Error('photo'); return `storage/v1/object/public/photos/${name}`;
}

export const getUser = async () => (supabase ? (await supabase.auth.getUser()).data.user : null);

export async function findProduct(name) {
  const { data } = await supabase.from('products').select('id,name').ilike('name', `%${name.slice(0, 24)}%`).limit(1);
  return data?.[0] ?? null;
}

export async function addToCart(productId, offerId = null) {
  const { error } = await supabase.rpc('cart_add', { p_product: productId, p_offer: offerId });
  return !error;
}

export async function toggleFavorite(productId) {
  const { data, error } = await supabase.rpc('favorite_toggle', { p_product: productId });
  return error ? null : data; // true = добавлено, false = убрано
}

export async function counts() {
  const [c, f, o] = await Promise.all([
    supabase.from('cart_items').select('qty'),
    supabase.from('favorites').select('product_id', { count: 'exact', head: true }),
    supabase.from('orders').select('id', { count: 'exact', head: true })
  ]);
  return { cart: (c.data ?? []).reduce((s, r) => s + r.qty, 0), fav: f.count ?? 0, orders: o.count ?? 0 };
}

export const createOrder = (address, payment) => supabase.rpc('create_order_from_cart', { p_address: address ?? null, p_payment: payment ?? 'card' });
