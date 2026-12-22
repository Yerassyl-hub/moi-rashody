'use strict';
/**
 * Фоновый обработчик: принимает уведомления об оплате, хранит страницы для работы без сети, отдаёт новую версию.
 * Строки между метками подставляет tools/pack-iphone.mjs: номер версии, что нового и отпечатки всех файлов.
 */
const V = {
 "code": 2,
 "name": "1.0",
 "what": [
  "Первая версия для айфона"
 ],
 "mark": "001ea7ac",
 "files": {
  "index.html": "80a097526415f232a7ece2f7c17d15fc458be58420d4bcee47c4f193eac8be7f",
  "app.html": "3b2b29d9029752efd252b1cdd94d5420242945035a31a7c8d7aab2bd54ba23c0",
  "manifest.webmanifest": "66cb9debcf2bc3ed179019794e529cfa9b418bffc4b6dfdec13a1c8d941a9dcc",
  "iphone/app.css": "2ff9821d1a799aa9cc5d2c671e0de8e27eee3155ba6d1366724dab00183e3d45",
  "iphone/core.js": "f8f8c3927cf39a933d36a6e69a80086ad958af31c74a6bd25e4c8b20b6d710ce",
  "iphone/app.js": "7db03100334cc6bd6bff472015cfd10de9501decfc5803e29d35373413ae67ff",
  "iphone/icons.js": "022d39125756f353ae15a6b161d404cb5fb428215307738c1413acbc7a9a1ffe",
  "iphone/import.js": "7d8e7298d2116f25f738f4f45c7c478e8e704793e29093c07903328cca86362c",
  "iphone/boot.js": "6198230150a867eb30694f62b97bdb7509b548722981c743ba4d7f3b704607ce",
  "iphone/catch.js": "d2c4909464be718912d864907254a5420f9b5a2a1bb955124ca258ba4c9dfc8c",
  "iphone/store.js": "d6a0803a482e9642f63fb4e558e441733172ac1fa625984fca261b3a582b6af1",
  "iphone/relay.js": "b6753c796e2dd2fb2e7a7829bb0e71f73950ea55147be5b2aa924c7842b99e0c",
  "iphone/phone.js": "4f37e7eb86a60976373a112cdaf2be5b8b0203fc466b30989554beacc707c6f9",
  "iphone/setup.js": "28e671211e43ef77d2cca493db9b86b6a06849a4e2f121785b2b122e1922b606",
  "iphone/iphone.css": "dbeee6bf396fc081ce3d12eeb69e9244d893e8f1a439677ca052730df5f0d622",
  "iphone/install.css": "6734f02fd8c1125cc24f8cb9e83bf02a4fe82820bddba3b8a3a970a1b1ac8603",
  "iphone/icon-180.png": "71c73ebf8f15d7a5626c13eb30e0335f0b976fc4ce1af80b2d7d1ad82afe2351",
  "iphone/icon-192.png": "45be598d7ece258b2460d3dad5202dae561d1a51a035757aeb62b65962c8cb6f",
  "iphone/icon-512.png": "d305294e0e7af0a610d04487b108898ed09635f6a3f8f24e75f983f06b3bf2ab",
  "iphone/icon-mask.png": "da2698d034fa89650ce4cb12285e49a861be00184075b70ffe191657d24539ea",
  "iphone/install.js": "bac0979cc9e3ee181d0d34cc65bd5c32186128891102340ae5e2a75c79c15ff2",
  "iphone/version.js": "b1d0a35ae7c98a8c75b0a4805f2f06e47e53e7e4ebf5dccbba8529d853353193",
  "iphone/lib/pdf.js": "5b5799e6f8c680663207ac5b42ee14eed2a406fa7af48f50c154f0c0b1566946",
  "iphone/lib/pdf.worker.js": "feabdf309770ed24bba31a5467836cdc8cf639c705af27d52b585b041bb8527b",
  "iphone/fonts/latin.woff2": "b14f1edee95a57f8782d505232e54584c80c673acbd25a0e7c6366332977b47d",
  "iphone/fonts/cyr.woff2": "a7dc739efa0c2d4066164b40b15276440978d8efb6003b5f10a6b9c3e5c1cd30",
  "iphone/fonts/kaz.woff2": "73249ccb96d45b9fb3cc3a5fb531b045e990d841216f63e63430ea920f686206",
  "iphone/fonts/tenge.woff2": "399a761102e6de1f6f0a554fe2ff8e2d4eb6c33e47950331c00ffbad80f9f25a"
 }
};
importScripts('iphone/catch.js?d2c4909464be', 'iphone/store.js?d6a0803a482e');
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
const KIND = { card: 'покупка', apple: 'Apple Pay', palm: 'Kaspi Алақан', transfer: 'перевод', cash: 'снятие наличных' };
/** Заголовок, текст и метка: два уведомления с одной меткой не копятся, второе встаёт на место первого. */
function words(r) {
  const t = r.tx;
  if (t) {
    const head = `${money(t.a)} · ${t.w || KIND[t.k] || 'оплата'}`;
    return t.c && r.cat ? [head, `Записал в «${r.cat.n}». Нажмите, если это не так`, t.id] : t.c || t.x ? [head, 'Уже записано', t.id] : [head, 'На что потратили? Нажмите и отметьте', t.id];
  }
  if (r.need) return [`${r.need.w || 'Оплата'}${r.need.f ? ' · ' + r.need.f : ''}`, 'Сколько это в тенге? Нажмите и запишите', 'need'];
  if (r.what === 'probe') return ['Уведомления работают', 'Осталось добавить команду', 'setup'];
  if (r.what === 'test') return ['Команда работает', 'Теперь оплаты будут записываться сами', 'setup'];
  return ['Это не трата, ничего не записал', r.no ? r.no[0].toUpperCase() + r.no.slice(1) : 'Уже видел это уведомление', 'skip'];
}
async function handle(e) {
  let r;
  try { r = await Store.receive(e.data.json()); } catch (x) {
    r = { what: 'skip', no: 'не получилось прочитать, откройте приложение' };
    Store.apply([['log', { t: Date.now(), r: 'ошибка в приложении', s: String(x && x.stack || x) }]]).catch(() => {});
  }
  // Safari отбирает разрешение, если на push ничего не показать, поэтому уведомление есть всегда, но не о трате оно беззвучное.
  const [title, body, tag] = words(r), quiet = r.what === 'skip' || r.what === 'again' || r.what === 'same';
  await self.registration.showNotification(title, { body, tag, silent: quiet, lang: 'ru', icon: BASE + 'iphone/icon-192.png', data: { id: r.tx ? r.tx.id : '' } });
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage('new');
  await badge();
}
async function badge() { try { const n = await Store.waiting(); await (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()); } catch (x) { /* значок с числом есть не везде */ } }
self.addEventListener('push', e => e.waitUntil(handle(e)));

/** Что спросить, кладём в базу: приложение прочтёт это и когда просыпается, и когда запускается с нуля. */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const id = e.notification.data && e.notification.data.id;
    if (id) await Store.apply([['kv', 'ask', id]]);
    const c = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
    if (c) { c.postMessage('ask'); try { await c.focus(); return; } catch (x) { /* тогда откроем заново */ } }
    await self.clients.openWindow(BASE + 'app.html');
  })());
});
/** iOS отменила подписку: приложение скажет об этом при входе, а человеку раньше скажет команда, ей ответит приёмник. */
self.addEventListener('pushsubscriptionchange', e => e.waitUntil(Store.apply([['kv', 'subbed', null]])));
