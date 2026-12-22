'use strict';
/* Общее для главного окна и для окна вопроса: данные, числа, категории, листы. */
const A = window.Android;
const I = window.IPHONE || null;                                            // те же страницы на айфоне, см. kaspi-app/iphone
addEventListener('error', e => A.oops(`${e.message} ${e.filename}:${e.lineno}`));
addEventListener('unhandledrejection', e => A.oops(String(e.reason && e.reason.stack || e.reason)));
const NB = '\u00a0';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const icon = n => `<svg class="i" viewBox="0 0 256 256" aria-hidden="true"><path d="${ICON[n] || ICON.question}"/></svg>`;

/** Отступы под часы и под жест «домой». */
function insets(d) { const s = document.documentElement.style; s.setProperty('--top', d.t + 'px'); s.setProperty('--bottom', d.b + 'px'); }
const refit = () => $$('.hero,.amt,.sumin').forEach(fit);
addEventListener('resize', refit);
/** Экран показывается сразу целиком, без пустых мест вместо букв. */
const reveal = () => { document.body.classList.remove('wait'); refit(); };
document.fonts.load('300 1em Geo', 'Аa1₸').then(reveal, reveal);
setTimeout(reveal, 1500);

/* ---------- числа и даты ---------- */
const group = n => String(n).replace(/\B(?=(\d{3})+$)/g, NB);
const num = t => group(Math.round(Math.abs(t) / 100));                      // тиыны → «12 450»
const exact = t => { t = Math.abs(t); const f = t % 100; return group(Math.floor(t / 100)) + (f ? ',' + String(f).padStart(2, '0') : ''); };
const tiyn = s => { const m = String(s).replace(/[^\d.,]/g, '').replace(',', '.').match(/^\d*(?:\.\d{0,2})?/); return m && +m[0] ? Math.round(+m[0] * 100) : 0; };
const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c; };
const pad = n => String(n).padStart(2, '0');
const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const date = k => { const [y, m, d] = k.split('-'); return new Date(+y, m - 1, +(d || 1), 12); };
const add = (k, n) => { const d = date(k); d.setDate(d.getDate() + n); return key(d); };
const today = () => key(new Date());
const M1 = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const M2 = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const M3 = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WD = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const year = () => new Date().getFullYear();
const monthName = m => { const d = date(m); return M1[d.getMonth()] + (d.getFullYear() === year() ? '' : ' ' + d.getFullYear()); };
const dayName = (k, wd = true) => {
  const d = date(k), t = today();
  if (k === t) return 'Сегодня';
  if (k === add(t, -1)) return 'Вчера';
  return d.getDate() + ' ' + M2[d.getMonth()] + (d.getFullYear() === year() ? '' : ' ' + d.getFullYear()) + (wd ? ', ' + WD[d.getDay()] : '');
};
const clock = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const daysIn = m => { const [y, n] = m.split('-'); return new Date(y, n, 0).getDate(); };

/** Число всегда целиком на экране: если длинное, шрифт меньше. */
function fit(h) {
  if (!h) return;
  h.style.fontSize = '';
  const w = h.parentElement.clientWidth, was = h.style.width;
  if (!w) return;                                                          // окно вопроса готовится заранее и ещё не имеет размера
  h.style.width = 'max-content';
  const k = w / h.offsetWidth;
  h.style.width = was;
  if (k < 1) h.style.fontSize = parseFloat(getComputedStyle(h).fontSize) * k * .985 + 'px';
}
/** Поле суммы: знак ₸ стоит вплотную к числу и едет за ним. */
const sumHTML = (v, label, auto) => `<label class="sumin"><span><b aria-hidden="true">${v || '0'}</b><input inputmode="decimal" autocomplete="off" aria-label="${label}" placeholder="0" value="${v}" ${auto ? 'autofocus' : ''}></span><i>₸</i></label>`;
function sumField(box, cents = true) {
  const i = $('input', box), b = $('b', box), draw = () => { b.textContent = i.value || '0'; fit(box); };
  const tidy = s => { const v = s.replace(cents ? /[^\d.,]/g : /\D/g, '').replace('.', ','), [w, f] = v.split(','); return group(w.replace(/^0+(?=\d)/, '').slice(0, 9)) + (f === undefined ? '' : ',' + f.slice(0, 2)); };
  i.addEventListener('input', () => {
    const at = i.value.length - i.selectionEnd;
    i.value = tidy(i.value);
    const p = Math.max(0, i.value.length - at); i.setSelectionRange(p, p); draw();
  });
  if (I) I.pad(i, box, cents, v => { i.value = tidy(v); draw(); });
  i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); });
  draw();
  return i;
}

/* ---------- данные ---------- */
const D = { tx: new Map(), cats: [], rules: {}, set: {}, perm: {}, ver: '', code: 0, web: 0 };
const START = [['food', 'Продукты', 'shopping-cart'], ['cafe', 'Кафе', 'coffee'], ['delivery', 'Доставка', 'scooter'], ['taxi', 'Такси', 'taxi'], ['bus', 'Транспорт', 'bus'], ['clothes', 'Одежда', 't-shirt'], ['phone', 'Связь', 'sim-card'], ['home', 'Дом', 'house'],
  ['health', 'Здоровье', 'first-aid-kit'], ['study', 'Учёба', 'graduation-cap'], ['fun', 'Отдых', 'popcorn'], ['friends', 'Друзьям', 'users'], ['subs', 'Подписки', 'repeat'], ['other', 'Другое', 'dots-three-circle']];
function load() {
  const j = JSON.parse(A.load());
  if (!j.cats.length) START.forEach(([id, n, i], o) => { const c = { id, n, i, o, h: 0 }; j.cats.push(c); A.saveCat(JSON.stringify(c)); });
  D.tx = new Map(j.tx.map(t => [t.id, t]));
  D.cats = j.cats; D.rules = j.rules || {}; D.set = j.set || {}; D.perm = j.perm || {};
  D.ver = j.ver; D.code = j.code; D.web = j.web; D.rev = j.rev; D.pay = j.pay || null; D.ask = j.ask || ''; D.upd = j.upd || null; D.old = j.old || null;
  if (j.ins) insets(j.ins);
  document.documentElement.dataset.theme = j.night ? 'dark' : 'light';
}
const KIND = {
  qr: ['Kaspi QR', 'qr-code'], transfer: ['Перевод', 'paper-plane-tilt'], payment: ['Платёж', 'invoice'], card: ['Покупка по карте', 'credit-card'],
  apple: ['Apple Pay', 'contactless-payment'], palm: ['Kaspi Алақан', 'hand-palm'], cash: ['Снятие наличных', 'money'], hand: ['Записано вручную', 'note-pencil'], other: ['Операция', 'receipt'],
};
const kind = t => KIND[t.k] || KIND.other;
const cat = id => D.cats.find(c => c.id === id);
const cats = () => D.cats.filter(c => !c.h).sort((a, b) => a.o - b.o);
const spends = () => [...D.tx.values()].filter(t => t.s < 0);
const open = t => !t.c && !t.x;                                            // ещё не подписано
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Оплата, о которой приложение только догадывается: сумму и время подтвердит человек. */
function caught(p) {
  const t = p.t || Date.now();
  return { id: uid(), t, d: key(new Date(t)), a: p.a || 0, s: -1, k: p.k || 'other', w: p.w || '', c: '', n: '', src: 'app', x: 0 };
}

function saveTx(t) { t.u = Date.now(); D.tx.set(t.id, t); A.saveTx(JSON.stringify(t)); }
function dropTx(id) { D.tx.delete(id); A.dropTx(id); }
function saveCat(c) { const i = D.cats.findIndex(x => x.id === c.id); if (i < 0) D.cats.push(c); else D.cats[i] = c; A.saveCat(JSON.stringify(c)); }
/** Категория с таким названием; если её нет, появится. */
function named(n, i) {
  const c = D.cats.find(x => x.n.toLowerCase() === n.toLowerCase());
  if (c) return c.id;
  const x = { id: 'c' + uid(), n, i, o: D.cats.length, h: 0 };
  saveCat(x);
  return x.id;
}
function setting(k, v) { D.set[k] = v; A.setting(k, JSON.stringify(v)); }

/* Название места без цифр и знаков: по нему запоминается, на что это обычно. */
const who = w => (w || '').toLowerCase().replace(/[^\p{L}\s]+/gu, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');
const GUESS = [
  ['delivery', /glovo|wolt|yandex.?eda|яндекс.?еда|chocofood|чокофуд|airba fresh|arbuz|арбуз/i],
  ['food', /magnum|магнум|small|galmart|анвар|anvar|toimart|metro cash|ramstore|арзан|корзин|fix price|супермаркет|маркет(?!инг)|market|продукт|green bazar|базар|азық|азык/i],
  ['taxi', /yandex.?(go|taxi)|яндекс.?(go|такси)|indrive|uber|такси|taxi/i],
  ['bus', /onay|онай|метро|автобус|\bbus\b|ktzh|ктж|тұлпар|tulpar|avtobus|astra ?bus/i],
  ['cafe', /kfc|burger|бургер|mcdonald|макдон|i.?m\b|starbucks|coffee|кофе|кафе|cafe|restaurant|ресторан|pizza|пицц|dodo|додо|salam bro|lanzhou|ланьчжоу|sushi|суши|шаурм|донер|doner|del papa|bahandi|бахандi|чайхан|столов|canteen/i],
  ['phone', /beeline|билайн|kcell|activ|актив|tele2|теле2|altel|алтел|казахтелеком|kazakhtelecom|megaline|интернет/i],
  ['subs', /netflix|spotify|apple\.com|itunes|google|youtube|steam|playstation|yandex.?plus|яндекс.?плюс|кинопоиск|chatgpt|openai|anthropic|claude|telegram|ivi|okko/i],
  ['health', /аптек|apteka|pharm|фарм|biosfera|биосфер|sadyhan|садыхан|клиник|clinic|invitro|инвитро|стомат|dent|медиц/i],
  ['home', /алсеко|alseco|ерц|коммун|водоканал|энерго|energo|газ\b|казтрансгаз|оси\b|кск/i],
  ['study', /универс|univer|iitu|мут\b|курс|school|школ|udemy|coursera|книг|book|меломан|meloman/i],
  ['clothes', /lc waikiki|defacto|zara|h&m|bershka|adidas|nike|lamoda|wildberries|ozon|dostyk plaza|mega\b|мега\b/i],
  ['fun', /кино|cinema|kinopark|chaplin|чаплин|арман|bowling|боулинг|game|концерт|ticketon|тикетон|sxodim|kassir/i],
];
/** На что это, скорее всего: так же, как в прошлый раз; по названию; по такой же сумме. */
function suggest(t) {
  const ok = id => { const c = id && cat(id); return c && !c.h ? id : ''; };
  const k = who(t.w);
  if (k && ok(D.rules[k])) return D.rules[k];
  if (t.w) for (const [id, re] of GUESS) if (re.test(t.w) && ok(id)) return id;
  if (t.a) {
    const same = spends().filter(x => x.c && x.id !== t.id && x.a === t.a && x.k === t.k && (!k || !who(x.w))).sort((a, b) => b.t - a.t)[0];
    if (same && ok(same.c)) return same.c;
  }
  return '';
}
/** Сначала то, что выбирают чаще. */
function favourites() {
  const from = Date.now() - 90 * 864e5, n = {};
  for (const t of D.tx.values()) if (t.c && t.t > from) n[t.c] = (n[t.c] || 0) + 1;
  return cats().map((c, i) => [c, (n[c.id] || 0) - i / 100]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}

/**
 * Если страница в миг появления только возвращается на экран, WebView может потерять последний кадр анимации, и лист или
 * затемнение под ним так и остались бы прозрачными. Поэтому вскоре после появления анимация снимается совсем: дальше от неё ничего не зависит.
 */
function settle(el, ms) {
  const still = () => el.classList.add('still');
  requestAnimationFrame(() => setTimeout(still, ms)); setTimeout(still, ms + 600);
}

/* ---------- лист снизу ---------- */
const stack = [];
function sheet(html, opt = {}) {
  const d = document.createElement('dialog');
  d.className = opt.cls || 'sheet';
  d.setAttribute('closedby', opt.lock ? 'none' : 'any');
  if (opt.label) d.setAttribute('aria-label', opt.label);
  d.innerHTML = html;
  document.body.append(d);
  let gone = false;
  const end = v => { if (d.isConnected) { if (d.open) d.close(); d.remove(); opt.onClose && opt.onClose(v); window.onSheets && onSheets(); } };
  d.finish = v => {
    if (gone) return; gone = true;
    stack.splice(stack.indexOf(d), 1);
    d.classList.add('bye');
    setTimeout(end, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 200, v);
  };
  /** Убирает лист сразу и молча: его место займёт другой. */
  d.drop = () => { gone = true; stack.splice(stack.indexOf(d), 1); d.close(); d.remove(); };
  d.addEventListener('cancel', e => { if (e.target !== d) return; e.preventDefault(); if (!opt.lock) d.finish(); });
  d.addEventListener('close', () => { if (!gone) { gone = true; stack.splice(stack.indexOf(d), 1); end(); } });
  if (!opt.lock && !('closedBy' in HTMLDialogElement.prototype)) {
    // Тап мимо листа закрывает его и там, где браузер этого ещё не умеет сам.
    const out = e => { const r = d.getBoundingClientRect(); return e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right; };
    let pressed = false;
    d.addEventListener('pointerdown', e => { pressed = out(e); });
    d.addEventListener('pointerup', e => { if (pressed && out(e)) d.finish(); });
  }
  d.addEventListener('click', e => { if (e.target.closest('[data-x]')) d.finish(); });
  stack.push(d);
  d.showModal();
  settle(d, 400);
  if (!d.querySelector('[autofocus]')) { d.tabIndex = -1; d.focus({ preventScroll: true }); d.style.outline = 'none'; }
  return d;
}
const X = `<button class="ib" data-x aria-label="Закрыть">${icon('x')}</button>`;

/* ---------- «На что?» ---------- */
/**
 * mode: ask — сразу после оплаты, одно касание; edit — правка; new — трата, которую вводит человек.
 * done(t) вызывается после каждого сохранения, close(как) — когда лист закрыт.
 * left — сколько ещё ждёт подписи: тогда после ответа сразу следующий вопрос.
 */
function askSheet(t, mode, { done, close, title, left } = {}) {
  const hint = t.c ? '' : suggest(t), d = { ...t }, ask = mode === 'ask', queue = left !== undefined;
  const [kn, ki] = kind(t);
  let all = mode === 'edit';

  const s = sheet(`
    <div class="sh"><div class="from">${mode === 'new' && t.k === 'hand' ? 'Новая трата' : icon(ki) + `<span>${esc(kn)}${t.w ? ' · ' + esc(t.w) : ''}</span>`}</div><i class="sp"></i>${X}</div>
    ${title ? `<p class="ask">${title}</p>` : ''}
    ${ask ? `<div><span class="amt">${exact(t.a)}<small>${NB}₸</small></span></div>` : sumHTML(t.a ? exact(t.a) : '', 'Сумма', mode === 'new' && !t.a)}
    ${queue ? `<p class="soft">${dayName(t.d, false)}${/^\d+$/.test(t.t) && t.src !== 'pdf' ? ', ' + clock(t.t) : ''}${left ? `. Ещё ${left}` : ''}</p>` : ''}
    ${ask || title ? '' : `<div class="chips"></div>`}
    <p class="ask">На что?</p>
    <div class="tiles"></div>
    <input class="in" name="note" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="Комментарий, если нужен" value="${esc(t.n || '')}">
    <div class="acts">
      ${mode === 'edit' ? `<button class="lnk bad" data-del>Удалить</button>` : ''}
      ${title ? `<button class="lnk" data-x>Я не платил</button>` : mode === 'new' ? '' : `<button class="lnk" data-off>${t.x ? 'Считать тратой' : 'Не трата'}</button>`}
      <i class="sp"></i>
      ${ask ? `<button class="lnk" data-later>${queue ? 'Пропустить' : 'Позже'}</button>` : `<button class="btn" data-ok>Готово</button>`}
    </div>`, { label: 'На что потратили', onClose: v => close && close(v) });

  const box = $('.sumin', s), sum = box && sumField(box), note = $('[name=note]', s), tiles = $('.tiles', s);
  fit($('.amt', s));
  function drawTiles() {
    let list = favourites();
    const first = d.c || hint;
    if (first) list = [cat(first), ...list.filter(c => c.id !== first)].filter(Boolean);
    const few = !all && list.length > 11;
    if (few) list = list.slice(0, 11);
    tiles.innerHTML = list.map(c => `<button class="tile${!d.c && c.id === hint ? ' hint' : ''}" data-c="${esc(c.id)}" ${d.c === c.id ? 'aria-pressed="true"' : ''}>${icon(c.i)}${esc(c.n)}</button>`).join('')
      + (few ? `<button class="tile new" data-all>${icon('caret-down')}Ещё</button>` : `<button class="tile new" data-new>${icon('plus')}Своя</button>`);
  }
  function drawDays() {
    const c = $('.chips', s); if (!c) return;
    const now = today(), y = add(now, -1), own = d.d !== now && d.d !== y;
    c.innerHTML = `<button data-d="${now}" aria-pressed="${d.d === now}">Сегодня</button><button data-d="${y}" aria-pressed="${d.d === y}">Вчера</button>`
      + `<label ${own ? 'aria-pressed="true"' : ''}>${own ? dayName(d.d, false) : 'Другой день'}<input type="date" max="${now}" value="${d.d}" aria-label="Дата"></label>`;
  }
  drawTiles(); drawDays();

  function commit() {
    if (sum) d.a = tiyn(sum.value);
    if (!d.a) { sum.focus(); s.classList.add('typing'); toast('Введите сумму'); return false; }
    d.n = note.value.trim();
    if (d.c && who(d.w)) { D.rules[who(d.w)] = d.c; A.rule(who(d.w), d.c); }
    saveTx(d);
    done && done(d);
    return true;
  }
  function chosen() {
    drawTiles();
    if (!commit()) return;
    if (!ask) { s.finish('ok'); return; }
    s.inert = true;                                              // второе касание не попадёт в другую категорию
    $('.amt', s).classList.add('ok');
    setTimeout(() => {
      if (queue) { s.finish('next'); return; }
      const c = cat(d.c), m = d.d.slice(0, 7), sofar = spends().filter(x => x.c === d.c && !x.x && x.d.slice(0, 7) === m).reduce((q, x) => q + x.a, 0);
      s.innerHTML = `<div class="done" role="status">${icon(c.i)}<div><b>${esc(c.n)}</b> ${exact(d.a)}${NB}₸<br><span class="soft">Всего за ${M1[date(m).getMonth()].toLowerCase()} ${num(sofar)}${NB}₸</span></div></div>`;
      setTimeout(() => s.finish('ok'), 1500);
    }, 330);
  }
  s.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.c) { d.c = b.dataset.c; d.x = 0; if (ask || (mode === 'new' && tiyn(sum.value))) chosen(); else drawTiles(); }
    else if ('all' in b.dataset) { all = true; drawTiles(); }
    else if ('new' in b.dataset) catSheet(null, c => { d.c = c.id; d.x = 0; if (ask) chosen(); else drawTiles(); });
    else if (b.dataset.d) { d.d = b.dataset.d; drawDays(); }
    else if ('later' in b.dataset) s.finish(queue ? 'next' : '');
    else if ('ok' in b.dataset) { if (mode === 'new' && !d.c) toast('Выберите, на что'); else if (commit()) s.finish('ok'); }
    else if ('off' in b.dataset) { d.x = d.x ? 0 : 1; if (d.x) d.c = ''; if (commit()) { s.finish(queue ? 'next' : 'ok'); toast(d.x ? 'Не считаю тратой' : 'Снова считаю'); } }
    else if ('del' in b.dataset) { dropTx(t.id); done && done(null); s.finish('ok'); toast('Удалено', () => { saveTx(t); done && done(t); }); }
  });
  s.addEventListener('change', e => { if (e.target.type === 'date' && e.target.value) { d.d = e.target.value; if (d.d !== t.d) d.t = date(d.d).getTime(); drawDays(); } });
  note.addEventListener('keydown', e => { if (e.key === 'Enter') { note.blur(); if (mode === 'edit' && commit()) s.finish('ok'); } });
  return s;
}

/* ---------- своя категория: название и иконка из списка ---------- */
function catSheet(c, done) {
  const n = c ? { ...c } : { id: 'c' + uid(), n: '', i: 'star', o: D.cats.length + 1, h: 0 };
  let picked = !!c;
  const used = c ? spends().filter(t => t.c === c.id).length : 0;
  const s = sheet(`
    <div class="sh"><h1 class="st">${c ? 'Категория' : 'Своя категория'}</h1><i class="sp"></i>${X}</div>
    <div class="pick"><span class="face"></span><input class="in big" name="n" maxlength="24" autocomplete="off" enterkeyhint="done" placeholder="Название" aria-label="Название" value="${esc(n.n)}"></div>
    <div class="icons">${ICON_GROUPS.map(([g, l]) => `<h3>${esc(g)}</h3><div>${l.map(i => `<button data-i="${i}" aria-label="${esc((ICON_WORDS[i] || [i])[0])}">${icon(i)}</button>`).join('')}</div>`).join('')}</div>
    <div class="acts">${c ? '<button class="lnk bad" data-del>Удалить</button>' : ''}<button class="btn" data-ok>Сохранить</button></div>`, { label: 'Категория' });
  const inp = $('[name=n]', s);
  const draw = scroll => {
    $('.face', s).innerHTML = icon(n.i);
    $$('.icons button', s).forEach(b => b.setAttribute('aria-pressed', b.dataset.i === n.i));
    if (scroll) { const b = $(`.icons [data-i="${n.i}"]`, s); b && b.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  };
  draw(!!c);
  inp.addEventListener('input', () => {
    n.n = inp.value.trim();
    if (picked) return;
    // Иконка подбирается по названию сама, пока человек не выбрал свою.
    const q = n.n.toLowerCase().replace(/ё/g, 'е');
    const hit = q.length > 1 && Object.entries(ICON_WORDS).find(([, w]) => w.some(x => { x = x.replace(/ё/g, 'е'); return q.split(/\s+/).some(p => p.startsWith(x) || (p.length > 2 && x.startsWith(p))); }));
    if (hit && hit[0] !== n.i) { n.i = hit[0]; draw(true); }
  });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
  s.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i) { n.i = b.dataset.i; picked = true; draw(); }
    else if ('ok' in b.dataset) {
      if (!n.n) { inp.focus(); toast('Введите название'); return; }
      const twin = cats().find(x => x.id !== n.id && x.n.toLowerCase() === n.n.toLowerCase());
      if (twin) { toast('Такая уже есть'); return; }
      saveCat(n); s.finish(); done && done(n);
    } else if ('del' in b.dataset) {
      if (cats().length < 2) { toast('Последнюю удалить нельзя'); return; }
      saveCat({ ...n, h: 1 }); s.finish(); done && done(null);
      toast(used ? 'Убрал из списка. Старые траты остались' : 'Удалено', () => { saveCat({ ...n, h: 0 }); done && done(n); });
    }
  });
  return s;
}

/* ---------- короткое сообщение ---------- */
let toastT;
function toast(text, act, name = 'Вернуть') {
  let o = $('.toast'); if (o) o.remove();
  o = document.createElement('div'); o.className = 'toast'; o.setAttribute('role', 'status'); o.textContent = text;
  if (act) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => { o.remove(); act(); }; o.append(b); }
  (stack[stack.length - 1] || document.body).append(o);
  o.offsetWidth; o.classList.add('on'); settle(o, 300);
  clearTimeout(toastT); toastT = setTimeout(() => { o.classList.remove('on', 'still'); setTimeout(() => o.remove(), 260); }, act ? 7000 : 2200);
}
