import { hydrateCatalog } from './catalog.js';
import { hydrateProducts, hydrateFavorites, hydrateOrders } from './data.js';
import { hydrateCart, cartAction } from './cart.js';
import { hydrateCabinet, hydrateAddProduct, hydrateSellerCatalog, sellerClick, sellerChange } from './seller.js';
import { hydrateAddresses, hydrateCards, hydrateReturns, hydrateReview, hydrateReviews, buyerClick } from './buyer.js';
import { hydrateProduct, hydrateChat, hydrateHelp } from './shop.js';
import { hydrateOrderDetail, hydrateReturnStatus } from './order.js';
import { hydrateSellerReviews, hydrateSellerReturns, hydrateSellerPromos } from './seller2.js';
import { hydrateSellerSettings, hydrateSellerLogistics, hydrateSellerStaff } from './seller3.js';
import { hydrateSellerAnalytics, hydrateSellerFinance, hydrateSellerDelivery, hydrateSellerApi } from './seller4.js';
import { hydrateNotifications, hydrateBonusHistory, hydrateInstallments, hydrateGift, hydrateCompare, hydrateStorefront } from './buyer2.js';
import { toast, leaves } from './ui.js';
import { supabase, getUser, findProduct, addToCart, toggleFavorite, counts, createOrder } from './supabase.js';

const cardName = (el) => {
  const card = el.closest('article, li, [data-product], .rounded-md, .rounded-lg') || el.parentElement;
  const h = card.querySelector('h1,h2,h3,h4,[class*="title-md"],[class*="headline"]');
  return (h?.textContent || '').trim();
};

async function paintBadges(root) {
  const user = await getUser();
  let cart = 0, fav = 0, orders = 0, name = 'Войти';
  if (user) {
    const [c, p] = await Promise.all([counts(), supabase.from('profiles').select('full_name,phone').eq('id', user.id).maybeSingle()]);
    ({ cart, fav, orders } = c); const f = p.data?.full_name?.trim();
    name = f ? f.split(/\s+/).map((w, i) => (i ? w[0] + '.' : w)).join(' ') : (p.data?.phone || 'Профиль');
  }
  const put = (href, n) => root.querySelectorAll(`a[href="${href}"] [data-component-id="badge-numeric"] span`).forEach((s) => (s.textContent = n));
  put('#cart', cart); put('#favorites', fav);
  root.querySelectorAll('a[href="#cart"]').forEach((a) => leaves(a).filter((n) => /^\d+$/.test(n.textContent.trim())).forEach((n) => (n.textContent = cart)));
  root.querySelectorAll('aside a[href="#orders"],aside a[href="#favorites"]').forEach((a) => leaves(a).filter((n) => /^\d+$/.test(n.textContent.trim())).forEach((n) => (n.textContent = a.getAttribute('href') === '#orders' ? orders : fav)));
  root.querySelectorAll('.material-symbols-outlined').forEach((ic) => {
    if (ic.textContent.trim() !== 'account_circle') return;
    const btn = ic.closest('button'); const lab = btn && leaves(btn).find((n) => n !== ic && n.textContent.trim());
    if (lab) lab.textContent = name; if (btn) btn.onclick = () => { location.hash = user ? '#/orders' : '#/login'; };
  });
}

export function bindScreen(slug, root) {
  if (!supabase) return;                 // демо-режим
  paintBadges(root);
  if (slug === 'cart') hydrateCart(root).then(() => paintBadges(root));
  if (slug === 'notifications') hydrateNotifications(root);
  if (slug === 'bonus-history') hydrateBonusHistory(root);
  if (slug === 'installments') hydrateInstallments(root);
  if (slug === 'gift') hydrateGift(root);
  if (slug === 'compare') hydrateCompare(root);
  if (slug === 'storefront') hydrateStorefront(root);
  if (slug === 'order-detail') hydrateOrderDetail(root);
  if (slug === 'return-status') hydrateReturnStatus(root);
  if (slug === 'product') hydrateProduct(root);
  if (slug === 'chat') hydrateChat(root);
  if (slug === 'help') hydrateHelp(root);
  if (slug === 'addresses') hydrateAddresses(root);
  if (slug === 'cards') hydrateCards(root);
  if (slug === 'returns') hydrateReturns(root);
  if (slug === 'review') hydrateReview(root);
  if (slug === 'reviews') hydrateReviews(root);
  if (slug === 'seller-analytics') hydrateSellerAnalytics(root);
  if (slug === 'seller-finance') hydrateSellerFinance(root);
  if (slug === 'seller-delivery') hydrateSellerDelivery(root);
  if (slug === 'seller-api') hydrateSellerApi(root);
  if (slug === 'seller-settings') hydrateSellerSettings(root);
  if (slug === 'seller-logistics') hydrateSellerLogistics(root);
  if (slug === 'seller-staff') hydrateSellerStaff(root);
  if (slug === 'seller-reviews') hydrateSellerReviews(root);
  if (slug === 'seller-returns') hydrateSellerReturns(root);
  if (slug === 'seller-promos') hydrateSellerPromos(root);
  if (slug === 'seller-cabinet') hydrateCabinet(root);
  if (slug === 'add-product') hydrateAddProduct(root);
  if (slug === 'seller-catalog') hydrateSellerCatalog(root);
  if (slug === 'login') bindAuth(root);
  if (slug === 'home') hydrateProducts(root);
  if (slug === 'catalog') hydrateCatalog(root);
  if (slug === 'favorites') hydrateFavorites(root);
  if (slug === 'orders') hydrateOrders(root);
}

// ---- делегирование кликов: корзина, избранное, оформление ----
document.addEventListener('click', (e) => { if (supabase) { sellerClick(e); buyerClick(e); } });
document.addEventListener('change', (e) => { if (supabase) sellerChange(e); });
document.addEventListener('click', async (e) => {
  if (!supabase) return;
  const act = e.target.closest('button[data-cart]'); if (act) return cartAction(act);
  const btn = e.target.closest('button');
  if (!btn) return;
  const text = btn.textContent.trim();
  const isHeart = btn.querySelector('.material-symbols-outlined')?.textContent.trim() === 'favorite';
  const isCart = /в корзину|выбрать$/i.test(text) && !/продавца/i.test(text);
  const isCheckout = /оформить заказ/i.test(text);
  if (!isHeart && !isCart && !isCheckout) return;

  const user = await getUser();
  if (!user) { toast('Войдите, чтобы продолжить'); location.hash = '#/login'; return; }

  if (isCheckout) {
    const addr = document.querySelector('input[name="delivery"]:checked')?.value;
    const pay = document.querySelector('input[name="payment"]:checked, input[name="pay_mob"]:checked')?.value || 'card';
    const { data, error } = await createOrder(/^[0-9a-f-]{36}$/.test(addr || '') ? addr : null, pay);
    if (error) return toast('Не удалось оформить заказ');
    toast(`Заказ № ${data} оформлен`); location.hash = '#/orders'; return;
  }
  const direct = btn.dataset.pid && { id: btn.dataset.pid };
  const p = direct || await findProduct(cardName(btn) || document.querySelector('h1')?.textContent || '');
  if (!p) return toast('Товар не найден в базе');
  if (isHeart) { const on = await toggleFavorite(p.id); toast(on ? 'Добавлено в избранное' : 'Убрано из избранного'); }
  else { toast((await addToCart(p.id, btn.dataset.offer || null)) ? 'Добавлено в корзину' : 'Ошибка корзины'); }
  paintBadges(document);
  if (isHeart && location.hash === '#/favorites') window.dispatchEvent(new Event('hashchange'));
});

// ---- вход по телефону + 6-значный код ----
// Заявка уходит в кабинет продавца. Владелец создаёт код и отправляет его покупателю в WhatsApp.
const WA = '77081241853';
function bindAuth(root) {
  const q = (id) => root.querySelector(`#${id},#m-${id}`), phoneForm = q('auth-phone-step'), otpForm = q('auth-otp-step');
  if (!phoneForm || !otpForm) return;
  const tel = phoneForm.querySelector('input[type="tel"]'), name = phoneForm.querySelector('input[type="text"]'), otp = otpForm.querySelector('input');
  const send = q('send-code-btn'), msg = q('copy-msg-btn')?.parentElement.nextElementSibling, digits = () => tel.value.replace(/\D/g, '').slice(-10);
  const nice = (d) => `+7 (${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6, 8)}-${d.slice(8)}`;
  let phone = '', reg = false;
  tel.value = '';
  const text = () => `Прошу активировать мой профиль в приложении «Свой магазин»! Мой номер ${digits().length === 10 ? nice(digits()) : '+7 (___) ___-__-__'}.`;
  const draw = () => { if (msg) msg.textContent = text(); };
  tel.addEventListener('input', draw); draw();
  // вкладки «Вход» и «Регистрация»
  const tabs = [...root.querySelectorAll('[data-auth-tab],[data-m-auth-tab]')], on = tabs[0]?.className, off = tabs[1]?.className;
  const pick = (r) => { reg = r; tabs.forEach((b) => (b.className = ((b.dataset.authTab ?? b.dataset.mAuthTab) === 'register') === r ? on : off)); [q('register-name-field'), q('register-consent')].forEach((e) => e?.classList.toggle('hidden', !r)); };
  tabs.forEach((b) => (b.onclick = () => pick((b.dataset.authTab ?? b.dataset.mAuthTab) === 'register')));
  const copy = q('copy-msg-btn'); if (copy) copy.onclick = async () => { try { await navigator.clipboard.writeText(text()); toast('Текст скопирован'); } catch { toast('Не удалось скопировать'); } };
  // номер WhatsApp открывает чат с готовым текстом
  leaves(root).filter((n) => /\+7 708 124 18 53/.test(n.textContent) && n !== msg).forEach((n) => { n.style.cursor = 'pointer'; n.classList.add('underline'); n.onclick = () => window.open(`https://wa.me/${WA}?text=${encodeURIComponent(text())}`, '_blank', 'noopener'); });
  const wait = leaves(otpForm).find((n) => /^Запросить/.test(n.textContent.trim())); if (wait) wait.textContent = 'Код действует 5 минут';
  // откуда берётся код: покупателю пишет владелец, владельцу код показывает его сервер
  const hint = document.createElement('div'); hint.id = 'code-hint'; hint.className = 'text-sm space-y-2 rounded-2xl p-3 text-left'; hint.style.cssText = 'background:rgba(20,184,166,.10);margin:12px 0';
  hint.innerHTML = '<p><b>Вы покупатель.</b> Владелец магазина пришлёт код в WhatsApp.</p><p><b>Вы владелец магазина.</b> Код показывает ваш сервер. Откройте ConnectBot. Введите команду <b style="white-space:nowrap">sudo market code</b>. Затем введите свой номер. Код действует 15 минут.</p>';
  otp.closest('div')?.after(hint);
  leaves(otpForm).forEach((n) => { const t = n.textContent.trim(); if (/^Код 2FA отправлен/.test(t)) n.textContent = 'Ваш номер'; else if (/^6-значный код/.test(t)) n.textContent = 'Код из 6 цифр'; else if (/^Сгенерирован/.test(t)) n.remove(); });
  const ask = async (e) => {
    e?.preventDefault(); if (digits().length !== 10) return toast('Введите номер телефона');
    if (reg && (name?.value.trim().length ?? 0) < 2) return toast('Введите имя');
    if (reg && !q('register-consent')?.querySelector('input').checked) return toast('Нужно согласие с условиями сервиса');
    phone = '+7' + digits(); send.disabled = true;
    const { error } = await supabase.auth.signInWithOtp({ phone, options: { data: reg ? { full_name: name.value.trim() } : {} } }); send.disabled = false;
    if (error) return toast(error.status === 429 ? 'Слишком много попыток. Подождите' : error.status === 503 ? 'Вход откроется после настройки магазина' : 'Не удалось отправить заявку');
    const shown = leaves(otpForm).find((n) => /^\+7/.test(n.textContent.trim())); if (shown) shown.textContent = nice(digits());
    phoneForm.classList.add('hidden'); otpForm.classList.remove('hidden'); otp.value = ''; otp.focus(); toast('Заявка отправлена');
  };
  phoneForm.addEventListener('submit', ask); if (send) send.onclick = ask;
  const back = q('change-phone-btn'); if (back) back.onclick = () => { otpForm.classList.add('hidden'); phoneForm.classList.remove('hidden'); };
  otpForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { error } = await supabase.auth.verifyOtp({ phone, token: otp.value.replace(/\D/g, ''), type: 'sms' });
    if (error) return toast(error.status === 429 ? 'Слишком много попыток. Подождите 10 минут' : 'Неверный код');
    toast('Вы вошли'); location.hash = '#/home';
  });
}
