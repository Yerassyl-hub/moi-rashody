'use strict';
/**
 * Хранилище на айфоне: одна база у страницы и у фонового обработчика, поэтому оплата записывается, даже когда приложение закрыто.
 * Строки те же, что в Db.java: суммы в тиынах.
 */
self.Store = (() => {
  const NAME = 'rashody', ALL = ['tx', 'cats', 'rules', 'kv', 'log'], LOG = 60, SAME = 4 * 60e3;
  const BLANK = { s: -1, k: '', w: '', c: '', n: '', src: '', x: 0, f: 0, u: 0 };
  let base = null;

  const done = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  function open() {
    if (base) return base;
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('tx', { keyPath: 'id' }).createIndex('t', 't');
      d.createObjectStore('cats', { keyPath: 'id' }); d.createObjectStore('rules', { keyPath: 'w' });
      d.createObjectStore('kv', { keyPath: 'k' }); d.createObjectStore('log', { autoIncrement: true });
    };
    return base = done(r).then(d => { d.onclose = () => { base = null; }; d.onversionchange = () => { d.close(); base = null; }; return d; });
  }
  /**
   * Всё внутри fn — одна запись целиком или ничего. Пока приложение спит, iOS может оборвать связь с базой или забыть ответить,
   * поэтому вторая попытка открывает базу заново. Повтор безопасен: неудачная попытка следов не оставляет.
   */
  function work(mode, fn) {
    const go = async () => {
      const t = (await open()).transaction(ALL, mode), of = n => t.objectStore(n);
      const end = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = () => no(t.error || new Error('база прервала запись')); });
      const s = { get: (n, k) => done(of(n).get(k)), all: n => done(of(n).getAll()), put: (n, v) => done(of(n).put(v)), del: (n, k) => done(of(n).delete(k)),
        near: (a, b) => done(of('tx').index('t').getAll(IDBKeyRange.bound(a, b))) };
      let out;
      try { out = await fn(s); } catch (e) { end.catch(() => {}); try { t.abort(); } catch (x) { /* уже прервана */ } throw e; }
      await end;
      return out;
    };
    const limited = () => { let id; return Promise.race([go(), new Promise((_, no) => { id = setTimeout(() => no(new Error('база не отвечает')), 5000); })]).finally(() => clearTimeout(id)); };
    return limited().catch(() => { base = null; return limited(); });
  }

  const kv = async (s, k, d) => { const r = await s.get('kv', k); return r === undefined ? d : r.v; };
  async function log(s, t, r, text) { const n = await s.put('log', { t, r, s: text }); if (n > LOG) await s.del('log', IDBKeyRange.upperBound(n - LOG)); }

  /** Правки со страницы, по порядку. */
  const apply = ops => work('readwrite', async s => {
    for (const [what, a, b] of ops) {
      if (what === 'tx') await s.put('tx', { ...BLANK, ...await s.get('tx', a.id), ...a });
      else if (what === 'drop') await s.del('tx', a);
      else if (what === 'cat') await s.put('cats', a);
      else if (what === 'rule') await s.put('rules', { w: a, c: b });
      else if (what === 'kv') await (b === null ? s.del('kv', a) : s.put('kv', { k: a, v: b }));
      else if (what === 'log') await log(s, a.t, a.r, a.s);
    }
  });
  const read = () => work('readonly', async s => ({ tx: await s.all('tx'), cats: await s.all('cats'), rules: await s.all('rules'), kv: await s.all('kv'), log: await s.all('log') }));

  const pad = n => String(n).padStart(2, '0');
  const day = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };

  /**
   * Сообщение от команды: записывает трату один раз, сколько бы раз и какими путями оно ни пришло.
   * what: new — записана; same — та же оплата уже пришла от другого приложения; sum — нужна сумма; again — это сообщение уже было;
   * test — команду запустили руками; probe — проверка из приложения; skip — не трата.
   */
  const receive = msg => work('readwrite', async s => {
    const at = msg.time ? msg.time * 1000 : Date.now(), seen = await kv(s, 'seen', []), was = seen.find(x => x[0] === msg.id);
    const cats = await s.all('cats'), named = c => cats.find(x => x.id === c && !x.h);
    if (was) { const tx = was[1] && await s.get('tx', was[1]); return { what: 'again', tx, cat: tx && named(tx.c) }; }
    const remember = async id => { seen.push([msg.id, id]); await s.put('kv', { k: 'seen', v: seen.slice(-300) }); };

    const raw = Catch.unpack(msg), text = [raw.app && `[${raw.app}]`, raw.title, raw.sub, raw.body].filter(Boolean).join(' | ');
    if (raw.body === 'probe') { await remember(''); await s.put('kv', { k: 'pushed', v: at }); return { what: 'probe' }; }
    await s.put('kv', { k: 'linked', v: at });
    if (!Catch.clean(raw.title + raw.sub + raw.body) || raw.body === 'triggered') { await remember(''); await log(s, at, 'команду запустили вручную', text); return { what: 'test' }; }   // пустое сообщение ntfy подписывает словом triggered
    await s.put('kv', { k: 'real', v: at });

    const p = Catch.parse(raw);
    if (p.no) { await remember(''); await log(s, at, p.no, p.hide ? '…' : Catch.mask(text, p.a)); return { what: 'skip', no: p.no }; }
    if (!p.a) {
      const need = { id: 'n' + msg.id, t: at, k: p.k, w: p.w, f: p.f };
      await remember(''); await s.put('kv', { k: 'need', v: [...await kv(s, 'need', []), need].slice(-9) }); await log(s, at, 'спросил сумму', Catch.mask(text));
      return { what: 'sum', need };
    }
    const twin = (await s.near(at - SAME, at + SAME)).filter(t => t.s < 0 && t.a === p.a && t.src !== p.src && t.src !== 'pdf').sort((a, b) => Math.abs(a.t - at) - Math.abs(b.t - at))[0];
    if (twin) {
      if (!twin.w && p.w) { twin.w = p.w; await s.put('tx', twin); }
      await remember(twin.id); await log(s, at, 'уже записано', Catch.mask(text, p.a));
      return { what: 'same', tx: twin, cat: named(twin.c) };
    }
    // Где уже платили, там категория та же, что в прошлый раз. Переводы всегда спрашиваем.
    const rule = p.w && p.k !== 'transfer' && await s.get('rules', Catch.who(p.w)), cat = rule && named(rule.c);
    const tx = { ...BLANK, id: 'n' + at.toString(36) + msg.id, t: at, d: day(at), a: p.a, k: p.k, w: p.w, c: cat ? cat.id : '', src: p.src, u: at };
    await s.put('tx', tx); await remember(tx.id); await log(s, at, 'записано', Catch.mask(text, p.a));
    return { what: 'new', tx, cat };
  });

  /** Сколько трат ждёт ответа: число на значке приложения. */
  const waiting = () => work('readonly', async s => (await s.all('tx')).filter(t => t.s < 0 && !t.c && !t.x).length + (await kv(s, 'need', [])).length);
  const get = k => work('readonly', s => kv(s, k));

  return { apply, read, receive, waiting, get, day };
})();
