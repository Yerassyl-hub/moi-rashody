'use strict';
/**
 * Хранилище на айфоне: одна база у страницы и у фонового обработчика, поэтому оплата записывается, даже когда приложение закрыто.
 * Строки те же, что в Db.java: суммы в тиынах.
 */
self.Store = (() => {
  const NAME = 'rashody', ALL = ['tx', 'cats', 'rules', 'kv', 'log'], LOG = 60, SAME = 4 * 60e3, TYPED = 20 * 60e3, CLOSE = 60e3, HALF = 12 * 36e5;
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
   * Та же оплата, пришедшая другой дорогой. Одинаковых оплат подряд бывает много, и каждая из них новая, поэтому чек узнаём по номеру,
   * а один чек подходит только к одной записи: r — номер чека, который к ней уже пришёл.
   */
  async function double(s, p, t, paper) {
    const near = async (from, to) => (await s.near(t - from, t + to)).filter(x => x.s < 0 && x.a === p.a && x.src !== 'pdf').sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t));
    // О том, что оплачено внутри Kaspi, он не уведомляет, поэтому уведомление с той же суммой минутой позже — уже другая оплата.
    if (p.src === 'screen') return (await near(CLOSE, CLOSE)).find(x => ['app', 'hand'].includes(x.src) ? x.t > t - 15e3 : !['screen', 'check'].includes(x.src));
    if (!paper) return (await near(SAME, SAME)).find(x => x.src !== p.src && (x.src !== 'screen' || Math.abs(x.t - t) < CLOSE));
    if (p.id) { const x = await s.get('tx', 'r' + p.id) || (await near(TYPED, TYPED)).find(x => x.r === p.id); if (x) return x; }
    // Из уведомления время приходит сразу, а руками сумму записывают после оплаты, когда вернулись из Kaspi.
    return (await near(SAME, TYPED)).find(x => x.src === 'check' ? !p.id && x.t === t && x.w === p.w : !x.r && (['app', 'hand'].includes(x.src) ? x.t > t - 90e3 : Math.abs(x.t - t) <= SAME));
  }

  /**
   * Экран «платеж принят» приходит не всегда один раз: iOS запускает команду при каждом открытии Kaspi, и за одной оплатой иногда следят двое,
   * а к прежнему экрану человек может вернуться. Ответ: two — второй сторож о той же оплате, он уже смотрел на Kaspi, когда она прошла;
   * more — кнопки «Оплатить» с этой суммой перед экраном не видели, а такая оплата недавно была; '' — новая оплата.
   */
  async function shown(s, p, raw, at) {
    const l = (await kv(s, 'shown', [])).filter(x => at - x.at < HALF), sign = [p.a, p.k, p.w].join('|'), same = l.filter(x => x.sign === sign).reverse();
    const two = same.find(x => !x.runs.includes(raw.run) && at - x.at <= Math.max(5, Math.min(60, raw.looks || 0)) * 1000), more = !two && !p.fresh && p.a && same[0];
    if (two) two.runs.push(raw.run);
    const keep = id => s.put('kv', { k: 'shown', v: [...l, ...id ? [{ sign, runs: [raw.run], at, id }] : []].slice(-20) });
    if (two) await keep();
    return { what: two ? 'two' : more ? 'more' : '', id: (two || more || {}).id, keep };
  }

  /**
   * Сообщение от команды: записывает трату один раз, сколько бы раз и какими путями оно ни пришло.
   * what: new — записана; same — та же оплата уже пришла другой дорогой; more — похоже на прежнюю, но если это ещё одна, её запишет нажатие;
   * sum — нужна сумма; again — это сообщение уже было;
   * test — команду запустили руками; probe — проверка из приложения; skip — не трата, а если это пришли деньги, то got — сколько и от кого,
   * и если слов об этом не было, more — трата, которую запишет нажатие; sight — автоматизация запустилась в первый раз, и видно, читается ли экран Kaspi;
   * old — уведомление от прежней команды «Мои расходы», когда новая уже запускается сама: она пришлёт его тоже.
   */
  const receive = msg => work('readwrite', async s => {
    const at = msg.time ? msg.time * 1000 : Date.now(), seen = await kv(s, 'seen', []), was = seen.find(x => x[0] === msg.id);
    const cats = await s.all('cats'), named = c => cats.find(x => x.id === c && !x.h);
    if (was) { const tx = was[1] && await s.get('tx', was[1]); return { what: 'again', tx, cat: tx && named(tx.c) }; }
    const remember = async id => { seen.push([msg.id, id]); await s.put('kv', { k: 'seen', v: seen.slice(-300) }); };

    const raw = Catch.unpack(msg), text = [raw.app && `[${raw.app}]`, raw.title, raw.sub, raw.body, raw.before && 'до: ' + raw.before].filter(Boolean).join(' | '), said = Catch.clean(raw.title + raw.sub + raw.body);
    if (msg.probe) { await remember(''); await s.put('kv', { k: 'pushed', v: at }); return { what: 'probe' }; }
    await s.put('kv', { k: 'linked', v: at }); await s.del('kv', 'moved');
    const had = await kv(s, 'cmd', 0), cmd = raw.hello || had || +!!raw.ours, note = async why => { await remember(''); await log(s, at, why, text); }, rows = raw.rows ? `, строк со словами: ${raw.rows}` : '';
    if (cmd !== had) await s.put('kv', { k: 'cmd', v: cmd });
    if (raw.hello) {
      if (!had) for (const k of ['armed', 'real', 'sight']) await s.del('kv', k);       // отметки остались от прежней команды, включена ли автоматизация новой, покажет Kaspi
      if (raw.sight) await s.put('kv', { k: 'sight', v: raw.sight });
      if (raw.auto) await s.put('kv', { k: 'armed', v: at });
      const armed = await kv(s, 'armed') || await kv(s, 'real');
      await note(`команда подключена, автоматизация ${raw.auto ? 'включена' : armed ? 'уже запускалась' : 'пока не запускалась'}, экран Kaspi ${{ yes: 'читается', no: 'закрыт от чтения' }[raw.sight] || 'не видела'}${rows}`);
      return { what: 'test', hello: true, sight: raw.sight, armed };
    }
    if (raw.sight) { for (const [k, v] of [['sight', raw.sight], ['armed', at]]) await s.put('kv', { k, v }); await note((raw.sight === 'yes' ? 'экран Kaspi читается' : 'экран Kaspi закрыт от чтения') + rows); return { what: 'sight', sight: raw.sight }; }
    if (!said || /^проверка$/i.test(said)) { await remember(''); await log(s, at, 'команду запустили вручную', text); return { what: 'test', armed: await kv(s, 'armed') || await kv(s, 'real') }; }
    // Прежняя команда записывает траты, пока новая не запустилась сама. В первый раз об одной оплате могут сказать обе.
    const old = cmd && raw.app === '' && !raw.ours, works = await kv(s, 'armed') || await kv(s, 'real'), late = await kv(s, 'late', {}), both = raw.ours && !works && late.s === said && at - late.at < CLOSE;
    if (old && works || both) { if (both) await s.put('kv', { k: 'real', v: at }); await note('прислала прежняя команда'); return { what: 'old' }; }
    if (old) await s.put('kv', { k: 'late', v: { s: said, at } });
    else if (!raw.paper) await s.put('kv', { k: 'real', v: at });             // чек приходит из «Поделиться» и об автоматизации ничего не говорит

    const p = raw.screen ? Catch.screen(raw.body, raw.before, at) : raw.paper ? Catch.receipt(raw.body, at) : Catch.parse(raw), t = p.t || at;
    if (p.no) {
      await remember(''); await log(s, at, p.no, p.hide ? '…' : Catch.mask(text, p.a));
      const m = p.maybe, more = m && m.a ? { ...BLANK, id: 'n' + at.toString(36) + msg.id, t: at, d: day(at), a: m.a, k: m.k, w: m.w, src: m.src, u: at } : null;
      return { what: 'skip', no: p.no, paper: raw.paper, got: p.got && !raw.paper ? { a: p.a, w: p.w, back: /верну/.test(p.no) } : null, more };
    }
    const before = raw.screen && !(p.id && await s.get('tx', 'r' + p.id)) && await shown(s, p, raw, at);
    if (before && before.what === 'two') { await remember(before.id); await log(s, at, 'та же оплата', Catch.mask(text, p.a)); const tx = await s.get('tx', before.id); return { what: 'again', tx, cat: tx && named(tx.c), need: tx ? null : { w: p.w } }; }
    if (!p.a) {
      if (before) await before.keep('need');
      const need = { id: 'n' + msg.id, t: at, k: p.k, w: p.w, f: p.f };
      await remember(''); await s.put('kv', { k: 'need', v: [...await kv(s, 'need', []), need].slice(-9) }); await log(s, at, 'спросил сумму', Catch.mask(text));
      return { what: 'sum', need };
    }
    const twin = raw.screen && p.id && await s.get('tx', 'r' + p.id) || !(before && before.what) && await double(s, p, t, raw.paper);
    if (twin) {
      if (before) await before.keep(twin.id);
      if (!twin.w && p.w) twin.w = p.w;
      if (raw.paper && twin.src !== 'check') twin.r = p.id || 'чек';
      await s.put('tx', twin); await remember(twin.id); await log(s, at, 'уже записано', Catch.mask(text, p.a));
      return { what: 'same', tx: twin, cat: named(twin.c) };
    }
    // Где уже платили, там категория та же, что в прошлый раз. Переводы всегда спрашиваем.
    const rule = p.w && p.k !== 'transfer' && await s.get('rules', Catch.who(p.w)), cat = rule && named(rule.c);
    const tx = { ...BLANK, id: p.id ? 'r' + p.id : 'n' + at.toString(36) + msg.id, t, d: day(t), a: p.a, k: p.k, w: p.w, c: cat ? cat.id : '', src: p.src, u: at, ...raw.screen && p.id ? { r: p.id } : {} };
    if (before && before.what === 'more') { await remember(before.id); await log(s, at, 'похоже на прежнюю, предложил записать ещё одну', Catch.mask(text, p.a)); return { what: 'more', tx: await s.get('tx', before.id), more: tx }; }
    if (before) await before.keep(tx.id);
    await s.put('tx', tx); await remember(tx.id); await log(s, at, 'записано', Catch.mask(text, p.a));
    return { what: 'new', tx, cat };
  });

  /** Сколько трат ждёт ответа: число на значке приложения. */
  const waiting = () => work('readonly', async s => (await s.all('tx')).filter(t => t.s < 0 && !t.c && !t.x).length + (await kv(s, 'need', [])).length);
  const get = k => work('readonly', s => kv(s, k));

  return { apply, read, receive, waiting, get, day };
})();
