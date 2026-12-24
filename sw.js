'use strict';
/**
 * Фоновый обработчик: принимает уведомления об оплате, хранит страницы для работы без сети, отдаёт новую версию.
 * Строки между метками подставляет tools/pack-iphone.mjs: номер версии, что нового и отпечатки всех файлов.
 */
const V = {
 "code": 6,
 "name": "1.3",
 "what": [
  "Пополнения и переводы вам больше не считаются тратами",
  "Прежние такие записи сам пометил «Не трата», из подсчёта они ушли"
 ],
 "mark": "b703911f",
 "files": {
  "index.html": "d3daa6da926fe2b2504059f22131e3c2ba6aeab5349c3089d9964050e3a991c4",
  "app.html": "81cd5c6354c73ead707a9d2916bad48a9311b989a1b856b75daf84d1bce2363c",
  "manifest.webmanifest": "66cb9debcf2bc3ed179019794e529cfa9b418bffc4b6dfdec13a1c8d941a9dcc",
  "iphone/app.css": "2ff9821d1a799aa9cc5d2c671e0de8e27eee3155ba6d1366724dab00183e3d45",
  "iphone/core.js": "f8f8c3927cf39a933d36a6e69a80086ad958af31c74a6bd25e4c8b20b6d710ce",
  "iphone/app.js": "a8398e4b6b786999a643204a2dfcaf18983634816575a2048770ddfb6579c31d",
  "iphone/icons.js": "022d39125756f353ae15a6b161d404cb5fb428215307738c1413acbc7a9a1ffe",
  "iphone/import.js": "7d8e7298d2116f25f738f4f45c7c478e8e704793e29093c07903328cca86362c",
  "iphone/boot.js": "6198230150a867eb30694f62b97bdb7509b548722981c743ba4d7f3b704607ce",
  "iphone/catch.js": "a7369b9135700d5981aa96bf878b85ea50f3e9824a153f1256b12e6cf0195e84",
  "iphone/store.js": "29e43887dea51c88413ec7e030357ce3be71e183b54c116aceded61e62b89dec",
  "iphone/relay.js": "b6753c796e2dd2fb2e7a7829bb0e71f73950ea55147be5b2aa924c7842b99e0c",
  "iphone/phone.js": "69abe2bea71e1b180ce81ec74ddebac6e42a1a9a3d46cdee037bad98875c5a86",
  "iphone/setup.js": "3a38e7f4a5d7bc9d1152ef60c2a0d4f0ed772033000d70b0e3698ee530bf35f7",
  "iphone/iphone.css": "3621f331e28229954125c0c776c6da4fab7d5ae54394265e1ce817c355dccf87",
  "iphone/install.css": "ecf15088a22c63a5cf51c959cf3332c0f7a46b2b2b0382a784a6a0e2138d75d0",
  "iphone/icon-180.png": "71c73ebf8f15d7a5626c13eb30e0335f0b976fc4ce1af80b2d7d1ad82afe2351",
  "iphone/icon-192.png": "45be598d7ece258b2460d3dad5202dae561d1a51a035757aeb62b65962c8cb6f",
  "iphone/icon-512.png": "d305294e0e7af0a610d04487b108898ed09635f6a3f8f24e75f983f06b3bf2ab",
  "iphone/icon-mask.png": "da2698d034fa89650ce4cb12285e49a861be00184075b70ffe191657d24539ea",
  "iphone/install.js": "ca157dc1343b55cb76c467501a80ea74d4f0e4fb363da13f2f4e67ef79fdb276",
  "iphone/version.js": "526f2cd4bd9a5670433ce76d689c437c46f87daa12efaa076967e087abbfe095",
  "iphone/lib/pdf.js": "5b5799e6f8c680663207ac5b42ee14eed2a406fa7af48f50c154f0c0b1566946",
  "iphone/lib/pdf.worker.js": "feabdf309770ed24bba31a5467836cdc8cf639c705af27d52b585b041bb8527b",
  "iphone/fonts/latin.woff2": "b14f1edee95a57f8782d505232e54584c80c673acbd25a0e7c6366332977b47d",
  "iphone/fonts/cyr.woff2": "a7dc739efa0c2d4066164b40b15276440978d8efb6003b5f10a6b9c3e5c1cd30",
  "iphone/fonts/kaz.woff2": "73249ccb96d45b9fb3cc3a5fb531b045e990d841216f63e63430ea920f686206",
  "iphone/fonts/tenge.woff2": "399a761102e6de1f6f0a554fe2ff8e2d4eb6c33e47950331c00ffbad80f9f25a"
 }
};
importScripts('iphone/catch.js?a7369b913570', 'iphone/store.js?29e43887dea5');
const BASE = new URL('./', location.href).pathname, CACHE = `rashody-${V.code}-${V.mark || ''}`, NB = '\u00a0';

/* ---------- страницы ---------- */
/** Каждый файл сверяется с отпечатком, чтобы новая страница не досталась вперемешку со старой. */
async function fill() {
  const c = await caches.open(CACHE);
  await Promise.all(Object.entries(V.files).map(async ([name, mark]) => {
    const r = await fetch(`${BASE}${name}?${mark.slice(0, 12)}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    const b = await r.arrayBuffer(), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
    if (h !== mark) throw new Error(`${name}: ещё старый`);
    await c.put(BASE + name, new Response(b, { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } }));
  }));
}
self.addEventListener('install', e => e.waitUntil(fill()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('rashody-') && n !== CACHE) await caches.delete(n);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(BASE)) return;
  const name = u.pathname.slice(BASE.length) || 'index.html';
  if (!(name in V.files)) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(BASE + name)).then(r => r || fetch(e.request)));
});
self.addEventListener('message', e => {
  if (e.data === 'about') e.ports[0].postMessage({ code: V.code, name: V.name, what: V.what });
  if (e.data === 'go') self.skipWaiting();
});

/* ---------- уведомления ---------- */
const money = t => { const f = t % 100, w = String(Math.floor(t / 100)).replace(/\B(?=(\d{3})+$)/g, NB); return w + (f ? ',' + String(f).padStart(2, '0') : '') + NB + '₸'; };
const KIND = { qr: 'Kaspi QR', payment: 'платёж', transfer: 'перевод', card: 'покупка', apple: 'Apple Pay', palm: 'Kaspi Алақан', cash: 'снятие наличных' };
/** Заголовок, текст и метка: два уведомления с одной меткой не копятся, второе встаёт на место первого. */
function words(r) {
  const t = r.tx;
  if (r.got) return [`${r.got.back ? 'Вернулось' : 'Пришло'}${r.got.a ? ' ' + money(r.got.a) : ''}${r.got.w ? ' · ' + r.got.w : ''}`, ...r.more ? ['В траты не записал. Если это заплатили вы, нажмите', r.more.id] : ['Это не трата, записывать не стал', 'skip']];
  if (r.more) return [`${money(r.more.a)} · ${r.more.w || KIND[r.more.k] || 'оплата'}`, 'Уже записано. Заплатили ещё раз? Нажмите, и запишу ещё одну', (r.tx ? r.tx.id : '') + '+'];
  if (t) {
    const head = `${money(t.a)} · ${t.w || KIND[t.k] || 'оплата'}`;
    return t.c && r.cat ? [head, `Записал в «${r.cat.n}». Нажмите, если это не так`, t.id] : t.c || t.x ? [head, 'Уже записано', t.id] : [head, 'На что потратили? Нажмите и отметьте', t.id];
  }
  if (r.need) return [`${r.need.w || 'Оплата'}${r.need.f ? ' · ' + r.need.f : ''}`, r.need.f ? 'Сколько это в тенге? Нажмите и запишите' : 'Сколько ушло? Нажмите и запишите', 'need'];
  if (r.what === 'probe') return ['Уведомления работают', 'Осталось добавить команду', 'setup'];
  if (r.what === 'test') return ['Команда работает', r.armed ? 'Оплаты снова записываются сами' : 'Вернитесь в приложение, остался один шаг', 'setup'];
  if (r.paper) return ['Чек не записал', r.no[0].toUpperCase() + r.no.slice(1), 'skip'];
  return ['Это не трата, ничего не записал', r.no ? r.no[0].toUpperCase() + r.no.slice(1) : 'Уже видел это уведомление', 'skip'];
}
async function handle(e) {
  let r;
  try { r = await Store.receive(e.data.json()); } catch (x) {
    r = { what: 'skip', no: 'не получилось прочитать, откройте приложение' };
    Store.apply([['log', { t: Date.now(), r: 'ошибка в приложении', s: String(x && x.stack || x) }]]).catch(() => {});
  }
  // Safari отбирает разрешение, если на push ничего не показать, поэтому уведомление есть всегда, но не о трате оно беззвучное.
  const [title, body, tag] = words(r), quiet = ['skip', 'again', 'same', 'more'].includes(r.what);
  await self.registration.showNotification(title, { body, tag, silent: quiet, lang: 'ru', icon: BASE + 'iphone/icon-192.png', data: { id: r.tx ? r.tx.id : '', more: r.more } });
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage('new');
  await badge();
}
async function badge() { try { const n = await Store.waiting(); await (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()); } catch (x) { /* значок с числом есть не везде */ } }
self.addEventListener('push', e => e.waitUntil(handle(e)));

/** Что спросить, кладём в базу: приложение прочтёт это и когда просыпается, и когда запускается с нуля. */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const { id, more } = e.notification.data || {};
    if (more) await Store.apply([['tx', more], ['kv', 'ask', more.id]]); else if (id) await Store.apply([['kv', 'ask', id]]);
    const c = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
    if (c) { c.postMessage('ask'); try { await c.focus(); return; } catch (x) { /* тогда откроем заново */ } }
    await self.clients.openWindow(BASE + 'app.html');
  })());
});
/** iOS отменила подписку: приложение скажет об этом при входе, а человеку раньше скажет команда, ей ответит приёмник. */
self.addEventListener('pushsubscriptionchange', e => e.waitUntil(Store.apply([['kv', 'subbed', null]])));
