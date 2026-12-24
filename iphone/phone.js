'use strict';
/**
 * Айфон вместо Android. Страницы просят телефон через window.Android (см. Bridge.java), здесь те же просьбы выполняет само веб-приложение.
 * Данные лежат в памяти, чтобы страница получала их сразу, а каждая правка сначала попадает в localStorage и только потом в базу:
 * iOS может усыпить приложение в ту же секунду, когда человек ушёл в Kaspi.
 */
(() => {
  const V = window.VERSION, WAL = 'rashody.wal', GO = 'rashody.go', FRESH = 30 * 60e3;
  const dark = matchMedia('(prefers-color-scheme:dark)'), root = document.documentElement;
  let M = { tx: new Map(), cats: [], rules: {}, kv: {}, log: [] }, reg = null, upd = null, going = false;
  const box = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* хранилище занято или закрыто */ } return null; };
  const wal = box(WAL) || [];
  const tell = (type, data) => window.onNative && onNative(type, data);
  const oops = text => Store.apply([['log', { t: Date.now(), r: 'ошибка в приложении', s: String(text).slice(0, 600) }]]).catch(() => {});

  /* ---------- память и база ---------- */
  function mem([what, a, b]) {
    if (what === 'tx') M.tx.set(a.id, { n: '', w: '', c: '', x: 0, f: 0, ...M.tx.get(a.id), ...a });
    else if (what === 'drop') M.tx.delete(a);
    else if (what === 'cat') { const i = M.cats.findIndex(c => c.id === a.id); if (i < 0) M.cats.push(a); else M.cats[i] = a; }
    else if (what === 'rule') M.rules[a] = b;
    else if (what === 'kv') { if (b === null) delete M.kv[a]; else M.kv[a] = b; }
  }
  let line = Promise.resolve();                                             // обращения к базе идут по одному
  const next = fn => line = line.then(fn).catch(e => { oops(e && e.stack || e); });
  const flush = () => next(async () => { const n = wal.length; if (!n) return; await Store.apply(wal.slice(0, n)); wal.splice(0, n); box(WAL, wal.length ? wal : null); });
  function write(...ops) { ops.forEach(mem); wal.push(...ops); box(WAL, wal); return flush(); }
  const refresh = () => flush() && next(async () => {
    const d = await Store.read();
    M = { tx: new Map(d.tx.map(t => [t.id, t])), cats: d.cats.sort((a, b) => a.o - b.o), rules: Object.fromEntries(d.rules.map(r => [r.w, r.c])), kv: Object.fromEntries(d.kv.map(r => [r.k, r.v])), log: d.log };
    wal.forEach(mem);                                                       // правки, сделанные, пока база читалась
  });

  /**
   * До версии 1.3 пришедшие деньги иногда записывались как трата. Слова каждого уведомления остались в журнале, поэтому такие записи находим и один раз
   * помечаем «Не трата». Если о том, кто кому платил, слов не было, а человек уже отметил категорию, верим ему.
   */
  function takeBack() {
    if (M.kv.tookBack) return;
    const wrong = [];
    for (const e of M.log) {
      if (e.r !== 'записано' || /^\[/.test(e.s)) continue;
      const p = Catch.parse(Catch.unpack({ text: e.s })), t = p.got && [...M.tx.values()].find(t => t.t === e.t && t.a === p.a && !t.x && ['kaspi', 'note', 'wallet'].includes(t.src));
      if (t && (!p.maybe || !t.c)) wrong.push(['tx', { id: t.id, x: 1, c: '', u: Date.now() }]);
    }
    write(...wrong, ['kv', 'tookBack', 1]).then(badge);
  }

  /* ---------- что спросить ---------- */
  const auto = t => ['wallet', 'kaspi', 'note', 'check', 'screen'].includes(t.src), asked = () => M.kv.asked || [];
  const came = t => t.src === 'check' ? Math.max(t.t, t.u || 0) : t.t;       // чек бывает и вчерашний, а спросить о нём надо сейчас
  /** Трата, о которой спросить сейчас: та, чьё уведомление нажали, или только что пришедшая. */
  function question() {
    const t = M.tx.get(M.kv.ask);
    if (t) return t.id;
    const now = Date.now(), l = [...M.tx.values()].filter(t => auto(t) && !t.c && !t.x && now - came(t) < FRESH && !asked().includes(t.id)).sort((a, b) => came(b) - came(a));
    return l.length ? l[0].id : '';
  }
  /** Поездка в Kaspi кнопкой снизу: о QR, переводах и платежах он уведомлений не шлёт, поэтому сумму спрашиваем после возврата. */
  function trip() {
    const need = (M.kv.need || [])[0];
    if (need) return { a: 0, w: need.w, k: need.k, t: need.t, f: need.f };
    const g = box(GO); if (!g) return null;
    const gone = Date.now() - g.t, caught = [...M.tx.values()].some(t => auto(t) && came(t) >= g.t - 5000);
    if (gone > FRESH || caught) { box(GO, null); return null; }
    return g.left && gone > 5000 ? { a: 0, w: '', k: g.k } : null;
  }

  /* ---------- уведомления ---------- */
  /**
   * Где остановилось включение автоучёта: 0 — уведомления, 1 — команда, 2 — автоматизация, 3 — работает.
   * На iOS 27 засчитывается только команда «Записать трату» (kv.cmd): в прежней, «Мои расходы», всё выбирали руками.
   */
  const stage = () => may() !== 'granted' || !M.kv.subbed ? 0 : !M.kv.linked || IPHONE.is27() && !M.kv.cmd ? 1 : M.kv.real || M.kv.armed ? 3 : 2;
  const may = () => 'Notification' in window && 'PushManager' in window ? Notification.permission : 'none';
  const hide = async tag => { try { for (const n of await reg.getNotifications(tag ? { tag } : {})) n.close(); } catch (e) { /* нечего закрывать */ } };
  async function badge() { try { const n = [...M.tx.values()].filter(t => t.s < 0 && !t.c && !t.x).length + (M.kv.need || []).length; await (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()); } catch (e) { /* числа на значке нет */ } }
  /**
   * Подписка и секретный адрес. Адрес меняется, только если iOS отменила прежнюю подписку: тогда команда шлёт в никуда,
   * поэтому шаг «Команда» становится невыполненным, пока она не ответит с новым адресом.
   */
  async function link() {
    const a = await Relay.connect(reg = await navigator.serviceWorker.ready), was = M.kv.address;
    if (a !== was || !M.kv.subbed) await write(['kv', 'address', a], ['kv', 'subbed', Date.now()], ...was && a !== was ? [['kv', 'moved', M.kv.linked ? 1 : null], ['kv', 'linked', null], ['kv', 'added', null]] : []);
  }
  /** Разрешение, адрес и проверка дороги. Вызывать из нажатия: иначе iOS не покажет вопрос. */
  async function allow() {
    const p = Notification.requestPermission();
    if (await p !== 'granted') return false;
    await link();
    Relay.probe(M.kv.address).catch(oops);
    return true;
  }
  /** При каждом входе: жива ли подписка. Без неё автоучёт честно показывается выключенным. */
  async function check() {
    if (may() !== 'granted' || !M.kv.address) return;
    if (!await reg.pushManager.getSubscription()) await write(['kv', 'subbed', null]);
    try { await link(); } catch (e) { if (navigator.onLine) oops(e); }
    tell('resume'); IPHONE.tick();
  }

  /* ---------- новая версия ---------- */
  function fresh(w) {
    const ch = new MessageChannel();
    ch.port1.onmessage = e => { if (e.data.code !== V.code) { upd = e.data; tell('update', upd); } };
    w.postMessage('about', [ch.port2]);
  }
  async function start() {
    if (!('serviceWorker' in navigator)) return;
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had || going) { going = true; location.reload(); } });
    navigator.serviceWorker.addEventListener('message', async () => { await refresh(); tell('resume'); IPHONE.tick(); badge(); });
    reg = await navigator.serviceWorker.register(new URL('../sw.js', document.baseURI), { scope: new URL('../', document.baseURI).pathname, updateViaCache: 'none' });
    if (reg.waiting) fresh(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) fresh(w); }); });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    badge(); hide('skip');
    await check();
  }
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { const g = box(GO); if (g && !g.left) { g.left = Date.now(); box(GO, g); } return; }
    await refresh(); tell('resume'); IPHONE.tick();
    if (reg) { hide('skip'); reg.update().catch(() => {}); }
  });
  dark.addEventListener('change', () => tell('resume'));

  /* ---------- клавиатура не закрывает лист ---------- */
  const eye = window.visualViewport;
  function lift() {
    const gap = innerHeight - eye.height, up = eye.scale < 1.05 && gap > 120;
    root.style.setProperty('--kb', (up ? Math.max(0, gap - eye.offsetTop) : 0) + 'px');
    root.style.setProperty('--see', up ? eye.height + 'px' : '100%');
    const f = document.activeElement;
    if (up && f && f.matches('input')) f.scrollIntoView({ block: 'nearest' });
  }
  if (eye) { eye.addEventListener('resize', lift); eye.addEventListener('scroll', lift); }

  const api = {
    load() {
      const set = {}; for (const k in M.kv) if (k.startsWith('set.')) set[k.slice(4)] = M.kv[k];
      return JSON.stringify({ ver: V.name, code: V.code, web: V.code, night: dark.matches, tx: [...M.tx.values()].filter(t => t.s < 0).sort((a, b) => b.t - a.t), cats: M.cats, rules: M.rules, set,
        perm: { screen: stage() === 3 }, pay: trip(), ask: question(), upd: going ? null : upd, old: null });
    },
    saveTx(j) { const t = JSON.parse(j); write(['tx', t]).then(badge); if (t.c || t.x) hide(t.id); },
    saveAll(j) { write(...JSON.parse(j).map(t => ['tx', t])); },
    dropTx(id) { write(['drop', id]).then(badge); hide(id); },
    saveCat(j) { write(['cat', JSON.parse(j)]); },
    rule(w, c) { write(['rule', w, c]); },
    setting(k, j) { write(['kv', 'set.' + k, JSON.parse(j)]); },
    trace: () => JSON.stringify(M.log),
    copy(text) { navigator.clipboard.writeText(text).catch(oops); },
    share(name, text) {
      const f = new File([text], name, { type: 'text/csv' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f] }).catch(() => {}); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
    },
    oops,
    go(k) { box(GO, { k, t: Date.now() }); },
    payDone() { if ((M.kv.need || []).length) write(['kv', 'need', M.kv.need.slice(1)]).then(badge); else box(GO, null); hide('need'); },
    askDone() { const id = question(); write(['kv', 'asked', [...asked(), id].slice(-20)], ['kv', 'ask', null]); },
    open() { IPHONE.setup(); },
    update() {
      going = true;
      if (reg && reg.waiting) { reg.waiting.postMessage('go'); setTimeout(() => { going = false; tell('progress', { err: 'Не получилось обновить. Закройте приложение и откройте снова.', enter: true }); }, 12000); }
      else location.reload();
    },
    ready() { start().catch(e => oops(e && e.stack || e)); },
  };
  window.Android = new Proxy(api, { get: (o, k) => o[k] || (() => {}) });
  window.Phone = { V, allow, may, stage, get kv() { return M.kv; }, get log() { return M.log; }, set: (k, v) => write(['kv', k, v]), wake: async () => { await refresh(); }, start: async () => { await refresh(); takeBack(); } };
})();
