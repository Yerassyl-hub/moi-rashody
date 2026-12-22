'use strict';
/* Главное окно: лента трат, статистика, настройки, обязательное обновление. */
$('#plus').innerHTML = icon('plus');
$('#gear').innerHTML = icon('gear-six');
$('.dock').innerHTML = [['transfer', 'paper-plane-tilt', 'Перевод'], ['qr', 'qr-code', 'Kaspi QR'], ['payment', 'invoice', 'Платёж']]
  .map(([k, i, n]) => (I ? `<a href="${I.links[k]}"` : '<button') + ` data-go="${k}" class="${k}">${icon(i)}${n}</${I ? 'a' : 'button'}>`).join('');

const V = { m: '', per: 'month', k: '', hero: 0 };
const sumOf = l => l.reduce((q, t) => q + t.a, 0);
const between = (a, b) => spends().filter(t => !t.x && t.d >= a && t.d <= b);

/* ---------- лента ---------- */
/** В ленте строка начинается с категории, внутри категории — с места, внутри места — с категории и даты. */
function rowHTML(t, inside) {
  const c = cat(t.c), un = open(t), [kn, ki] = kind(t), day = date(t.d).getDate() + ' ' + M3[date(t.d).getMonth()];
  const title = inside === 'cat' ? t.n || t.w || kn : un || t.x || !c ? t.w || kn : c.n;
  const sub = inside === 'cat' ? day : inside ? day + (t.n ? ' · ' + t.n : '') : un || t.x ? (t.w ? kn : '') : t.n || t.w;
  return `<button class="row${un ? ' q' : ''}${t.x ? ' off' : ''}" data-t="${esc(t.id)}">${inside === 'cat' ? '' : icon(un ? ki : t.x ? 'prohibit' : c ? c.i : 'question')}<span class="lead"><span class="t">${esc(title)}${sub ? `<em>${esc(sub)}</em>` : ''}</span><span class="n">${num(t.a)}</span></span></button>`;
}
function heroHTML(v) { return `<span class="hero" data-v="${v}">${num(v)}<small>${NB}₸</small></span>`; }
function tween(h, a, b) {
  if (a === b || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const t0 = performance.now(), n = h.firstChild;
  const step = t => { const p = Math.min(1, (t - t0) / 600), e = 1 - (1 - p) ** 3; n.data = num(a + (b - a) * e); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

function drawFeed() {
  const now = today(), m = V.m, cur = m === now.slice(0, 7), n = daysIn(m), day = cur ? +now.slice(8) : n;
  const list = spends().filter(t => t.d.slice(0, 7) === m).sort((a, b) => b.d.localeCompare(a.d) || b.t - a.t);
  const paid = list.filter(t => !t.x), total = sumOf(paid);
  const by = {}; for (const t of paid) by[+t.d.slice(8)] = (by[+t.d.slice(8)] || 0) + t.a;
  const max = Math.max(1, ...Object.values(by));
  const todo = spends().filter(open).sort((a, b) => b.t - a.t);
  const limit = D.set.limit || 0, left = limit - total, rest = n - day + 1;

  let sub = '';
  if (cur && limit) sub = left >= 0 ? `Осталось <b>${num(left)}</b> ${rest > 1 ? `на ${rest} ${plural(rest, 'день', 'дня', 'дней')}, по <b>${num(left / rest)}</b> в день` : 'на сегодня'}` : `Больше лимита на <b>${num(-left)}</b>`;
  else if (cur) sub = `Сегодня <b>${num(by[day] || 0)}</b>${NB}· в${NB}среднем <b>${num(total / day)}</b> в${NB}день`;
  else if (total) sub = `В среднем <b>${num(total / n)}</b> в день`;

  let bars = '';
  for (let i = 1; i <= n; i++) {
    const v = by[i] || 0;
    bars += `<i style="--v:${(v / max).toFixed(3)}" class="${v ? '' : 'zero '}${cur && i === day ? 'now' : cur && i > day ? 'off' : ''}"${i % 7 === 1 ? ` data-l="${i}"` : ''}></i>`;
  }

  const days = [...new Set(list.map(t => t.d))];
  const feed = days.map(d => {
    const l = list.filter(t => t.d === d);
    return `<section class="day" id="d${d}"><h2 class="dh" style="margin:0;font-weight:300;letter-spacing:0"><span>${dayName(d)}</span><span class="n">${num(sumOf(l.filter(t => !t.x)))}</span></h2>${l.map(t => rowHTML(t)).join('')}</section>`;
  }).join('');

  const f = $('#feed'), top = f.scrollTop, [nag, act] = I ? I.nag() : D.perm.dead ? ['Автоучёт остановился', 'Починить'] : D.set.had ? ['Автоучёт выключился', 'Включить'] : ['Включить автоучёт Kaspi', ''];
  f.innerHTML = `
    ${!reads() && !D.set.manual ? `<button class="todo" data-setup style="margin:0 0 14px">${nag}<i class="sp"></i>${act}${icon('caret-right')}</button>` : ''}
    <button class="per" data-months>${monthName(m)}${icon('caret-down')}</button>
    ${heroHTML(total)}
    ${D.tx.size ? `<p class="sub">${sub}</p>
    <div class="bars" role="img" aria-label="Траты по дням: ${monthName(m)}">${bars}</div>` : ''}
    ${todo.length ? `<button class="todo" data-todo>${todo.length} ${plural(todo.length, 'трата', 'траты', 'трат')} без подписи<i class="sp"></i>Подписать${icon('caret-right')}</button>` : ''}
    ${feed || `<p class="empty">${D.tx.size ? 'В этом месяце трат нет.' : I ? I.empty : 'Платите кнопками снизу. Kaspi откроется сам, а после оплаты приложение спросит, на что ушли деньги. Наличные добавляйте через плюс.'}</p>`}`;
  f.scrollTop = top;
  const h = $('.hero', f); fit(h);
  if (V.shown === m && V.hero !== total) tween(h, V.hero, total);
  V.shown = m; V.hero = total;
  if (D.tx.size) scrub($('.bars', f), {
    show: i => { const d = m + '-' + pad(i + 1); $('.per', f).firstChild.data = dayName(d); h.firstChild.data = num(by[i + 1] || 0); $('.sub', f).style.visibility = 'hidden'; },
    end: i => { $('.per', f).firstChild.data = monthName(m); h.firstChild.data = num(total); $('.sub', f).style.visibility = ''; },
    tap: i => { const s = $('#d' + m + '-' + pad(i + 1)); s && s.scrollIntoView({ block: 'start', behavior: 'smooth' }); },
  });
}
/** Палец ведёт по столбикам, число наверху показывает этот день. */
function scrub(box, on) {
  let was = -1, moved = false, down = false;
  const items = $$('i:not(.avg)', box);
  const at = e => { const r = box.getBoundingClientRect(); return Math.max(0, Math.min(items.length - 1, Math.floor((e.clientX - r.left) / r.width * items.length))); };
  const set = i => { if (i === was) return; if (was >= 0) { items[was].classList.remove('sel'); moved = true; } was = i; items[i].classList.add('sel'); on.show(i); A.tick && A.tick(); };
  const stop = tap => { if (!down) return; down = false; box.classList.remove('scrub'); items[was].classList.remove('sel'); const i = was; was = -1; on.end(i); if (tap && !moved) on.tap(i); moved = false; };
  box.addEventListener('pointerdown', e => { down = true; moved = false; box.setPointerCapture(e.pointerId); box.classList.add('scrub'); set(at(e)); });
  box.addEventListener('pointermove', e => { if (down) set(at(e)); });
  box.addEventListener('pointerup', () => stop(true));
  box.addEventListener('pointercancel', () => stop(false));
}

/* ---------- статистика ---------- */
const monday = k => add(k, -((date(k).getDay() + 6) % 7));
const IN = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
const PER = {
  week: { n: 8, of: monday, step: (k, n) => add(k, 7 * n), from: k => k, to: k => add(k, 6), unit: 'в неделю',
    label: k => { const d = date(k); return d.getDate() < 8 ? d.getDate() + ' ' + M3[d.getMonth()] : String(d.getDate()); },
    name: k => { const a = date(k), b = date(add(k, 6)); return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${M2[b.getMonth()]}` : `${a.getDate()} ${M3[a.getMonth()]} – ${b.getDate()} ${M3[b.getMonth()]}`; },
    than: (p, part) => part ? 'чем неделю назад' : 'чем неделей раньше' },
  month: { n: 7, of: k => k.slice(0, 7), step: (k, n) => { const d = date(k); d.setDate(1); d.setMonth(d.getMonth() + n); return key(d).slice(0, 7); }, from: k => k + '-01', to: k => k + '-' + pad(daysIn(k)), unit: 'в месяц',
    label: k => M3[date(k).getMonth()], name: monthName,
    than: (p, part, day) => part ? `чем к ${day} ${M2[date(p).getMonth()]}` : `чем в ${IN[date(p).getMonth()]}` },
  year: { n: 5, of: k => k.slice(0, 4), step: (k, n) => String(+k + n), from: k => k + '-01-01', to: k => k + '-12-31', unit: 'в год',
    label: k => k, name: k => k + ' год', than: (p, part) => part ? `чем к этому дню в ${p}` : `чем в ${p}` },
};
function frame(P, k) {
  const now = P.of(today());
  let end = now; for (let i = 0; i < P.n - 1 && end > k; i++) end = P.step(end, -1);
  end = end > k ? k : now;
  return Array.from({ length: P.n }, (_, i) => P.step(end, i - P.n + 1));
}
const barsHTML = (P, ks, k, of) => {
  const v = ks.map(of), max = Math.max(1, ...v);
  return `<div class="bars" role="img" aria-label="${ks.map((x, i) => P.name(x) + ': ' + num(v[i])).join(', ')}">${ks.map((x, i) => `<i style="--v:${(v[i] / max).toFixed(3)}" class="${v[i] ? '' : 'zero '}${x === k ? 'now' : ''}" data-l="${P.label(x)}"></i>`).join('')}</div>`;
};
function drawStats() {
  const P = PER[V.per], k = V.k, now = today(), from = P.from(k), to = P.to(k), part = now >= from && now < to;
  const list = between(from, to), total = sumOf(list), pk = P.step(k, -1);
  const gone = Math.round((date(now) - date(from)) / 864e5);
  let pto = P.to(pk); if (part) { const x = add(P.from(pk), gone); if (x < pto) pto = x; }
  const was = sumOf(between(P.from(pk), pto)), diff = total - was;
  const ks = frame(P, k), of = x => sumOf(between(P.from(x), P.to(x)));
  const full = ks.filter(x => P.to(x) < now).map(of).filter(Boolean), avg = full.length > 1 ? full.reduce((a, b) => a + b, 0) / full.length : 0;

  const g = {}; for (const t of list) { const c = cat(t.c) ? t.c : ''; (g[c] = g[c] || []).push(t); }
  const cs = Object.entries(g).map(([c, l]) => [c, sumOf(l), l.length]).sort((a, b) => b[1] - a[1]), top = cs.length ? cs[0][1] : 1;
  const w = {}; for (const t of list) { const x = who(t.w); if (x) { (w[x] = w[x] || { n: t.w, a: 0, c: 0, t: 0 }); w[x].a += t.a; w[x].c++; if (t.t > w[x].t) { w[x].t = t.t; w[x].n = t.w; } } }
  const ws = Object.entries(w).sort((a, b) => b[1].a - a[1].a).slice(0, 5);

  const s = $('#stats'), y = s.scrollTop;
  s.innerHTML = `
    <div class="seg" role="group" aria-label="Период">${[['week', 'Неделя'], ['month', 'Месяц'], ['year', 'Год']].map(([p, n]) => `<button data-per="${p}" aria-pressed="${V.per === p}">${n}</button>`).join('')}</div>
    <div class="nav"><button class="ib" data-step="-1" aria-label="Раньше">${icon('caret-left')}</button><span class="pn">${P.name(k)}</span><button class="ib" data-step="1" aria-label="Позже" ${P.of(now) <= k ? 'disabled' : ''}>${icon('caret-right')}</button></div>
    ${heroHTML(total)}
    <p class="sub">${was && total ? `На <b>${num(diff)}</b> ${diff > 0 ? 'больше' : 'меньше'}, ${P.than(pk, part, +pto.slice(8))}` : total ? `${list.length} ${plural(list.length, 'трата', 'траты', 'трат')}` : 'Трат нет'}</p>
    ${barsHTML(P, ks, k, of)}
    ${avg ? `<p class="sub" style="margin-top:14px">В среднем <b>${num(avg)}</b> ${P.unit}</p>` : ''}
    <div class="cs">${cs.map(([c, a, n]) => `<button class="cr" data-cat="${esc(c)}"><span class="row${c ? '' : ' q'}">${icon(c ? cat(c).i : 'question')}<span class="lead"><span class="t">${esc(c ? cat(c).n : 'Без подписи')}<em>${Math.round(a / total * 100) || '<1'}${NB}%</em></span><span class="n">${num(a)}</span></span></span><i class="meter" style="--v:${(a / top).toFixed(3)}"></i></button>`).join('')}</div>
    ${ws.length ? `<h2>Кому ушло больше всего</h2>${ws.map(([x, o]) => `<button class="row" data-who="${esc(x)}"><span class="lead"><span class="t">${esc(o.n)}${o.c > 1 ? `<em>${o.c} ${plural(o.c, 'раз', 'раза', 'раз')}</em>` : ''}</span><span class="n">${num(o.a)}</span></span></button>`).join('')}` : ''}`;
  s.scrollTop = y;
  const h = $('.hero', s); fit(h);
  scrub($('.bars', s), {
    show: i => { $('.pn', s).textContent = P.name(ks[i]); h.firstChild.data = num(of(ks[i])); $('.sub', s).style.visibility = 'hidden'; },
    end: i => { V.k = ks[i]; drawStats(); }, tap() {},
  });
}
/** Одна категория или один получатель: сколько по периодам и из чего сложилось. */
function groupSheet(title, ic, inside, test, edit) {
  const P = PER[V.per], ks = frame(P, V.k);
  const of = x => sumOf(between(P.from(x), P.to(x)).filter(test));
  const s = sheet('', { label: title, onClose: drawAll });
  const draw = () => {
    const l = between(P.from(V.k), P.to(V.k)).filter(test).sort((a, b) => b.t - a.t);
    s.innerHTML = `<div class="sh"><div class="from" style="color:var(--ink)">${icon(ic)}<span class="st" style="font-size:1.1875rem">${esc(title)}</span></div><i class="sp"></i>${edit ? `<button class="ib" data-edit aria-label="Изменить категорию">${icon('note-pencil')}</button>` : ''}${X}</div>
      <p class="soft" style="margin-top:12px">${P.name(V.k)}</p>${heroHTML(sumOf(l))}${barsHTML(P, ks, V.k, of)}<div style="margin-top:20px">${l.map(t => rowHTML(t, inside)).join('')}</div>`;
    fit($('.hero', s));
  };
  draw();
  s.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.t) askSheet(D.tx.get(b.dataset.t), 'edit', { done: draw });
    if ('edit' in b.dataset) { s.finish(); edit(); }
  });
}

/* ---------- меню месяцев, лимит, категории, настройки ---------- */
function monthsSheet() {
  const m = {}; for (const t of spends()) if (!t.x) m[t.d.slice(0, 7)] = (m[t.d.slice(0, 7)] || 0) + t.a;
  m[today().slice(0, 7)] = m[today().slice(0, 7)] || 0;
  const s = sheet(`<div class="sh"><h1 class="st">Месяц</h1><i class="sp"></i>${X}</div><div style="margin-top:10px">${Object.keys(m).sort().reverse().map(k => `<button class="row" data-m="${k}"><span class="lead"><span class="t"${k === V.m ? ' style="font-weight:480"' : ''}>${monthName(k)}</span><span class="n">${num(m[k])}</span></span></button>`).join('')}</div>`, { label: 'Месяц' });
  s.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { V.m = b.dataset.m; s.finish(); drawFeed(); $('#feed').scrollTop = 0; } });
}
function limitSheet() {
  const s = sheet(`<div class="sh"><h1 class="st">Лимит на месяц</h1><i class="sp"></i>${X}</div>
    ${sumHTML(D.set.limit ? num(D.set.limit) : '', 'Лимит', true)}
    <p class="note">Наверху будет видно, сколько осталось и сколько можно тратить в день.</p>
    <div class="acts">${D.set.limit ? '<button class="lnk" data-no>Без лимита</button>' : ''}<button class="btn" data-ok>Готово</button></div>`, { label: 'Лимит', onClose: () => { drawAll(); settings(); } });
  const i = sumField($('.sumin', s), false);
  s.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('ok' in b.dataset) { setting('limit', tiyn(i.value)); s.finish(); } if ('no' in b.dataset) { setting('limit', 0); s.finish(); } });
}
function catsSheet() {
  const s = sheet('', { label: 'Категории', onClose: drawAll });
  const draw = () => {
    s.innerHTML = `<div class="sh"><h1 class="st">На что уходят деньги</h1><i class="sp"></i>${X}</div>
    <button class="btn" data-new style="width:100%;margin:18px 0 8px">Добавить свою</button>
    ${cats().map(c => `<button class="line" data-c="${esc(c.id)}">${icon(c.i)}<span class="t">${esc(c.n)}</span>${icon('caret-right')}</button>`).join('')}`;
  };
  draw();
  s.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('new' in b.dataset) catSheet(null, draw); if (b.dataset.c) catSheet(cat(b.dataset.c), draw); });
}
/** Включено и работает: бывает, что телефон закрыл чтение экрана, а переключатель оставил. */
const reads = () => D.perm.screen && !D.perm.dead;
function permLines() {
  if (I) return I.lines();
  const p = D.perm, st = (ok, a) => ok ? '<span class="state">Включено</span>' : `<span class="state no">${a || 'Включить'}</span>`;
  return `<button class="line two" data-open="screen">${icon('eye')}<span class="t">Сумма с экрана Kaspi<small>${p.dead ? 'Телефон остановил чтение' : p.screen && p.blind ? 'Kaspi скрывает экран, сумму спрошу после возврата' : 'QR, переводы и платежи'}</small></span>${st(reads(), p.dead && 'Починить')}</button>
    <button class="line two" data-open="push">${icon('bell-ringing')}<span class="t">Уведомления Kaspi<small>Покупки картой</small></span>${st(p.push)}</button>
    ${p.notify === false ? `<button class="line two" data-open="notify">${icon('warning-circle')}<span class="t">Показывать вопросы<small>Уведомления этого приложения</small></span>${st(false)}</button>` : ''}
    ${p.back === false && p.screen ? `<button class="line two" data-open="back">${icon('arrow-u-up-left')}<span class="t">Возврат из Kaspi<small>Включите пункт про окна в фоновом режиме</small></span>${st(false)}</button>` : ''}
    ${p.auto ? `<button class="line two" data-open="auto">${icon('arrow-clockwise')}<span class="t">Автозапуск<small>Чтобы телефон не выключал учёт</small></span>${icon('caret-right')}</button>` : ''}`;
}
let setOpen = null;
function settings() {
  if (setOpen) return;
  const s = setOpen = sheet('', { label: 'Настройки', onClose: () => { setOpen = null; } });
  s.draw = () => {
    s.innerHTML = `<div class="sh"><h1 class="st">Настройки</h1><i class="sp"></i>${X}</div>
    <div style="margin-top:8px">
      ${permLines()}
      <button class="line" data-a="cats">${icon('squares-four')}<span class="t">Категории</span>${icon('caret-right')}</button>
      <button class="line" data-a="limit">${icon('sliders-horizontal')}<span class="t">Лимит на месяц</span><span class="state">${D.set.limit ? num(D.set.limit) + NB + '₸' : 'Нет'}</span></button>
      <button class="line two" data-a="pdf">${icon('file-arrow-up')}<span class="t">Загрузить выписку Kaspi<small>PDF из Kaspi Gold, чтобы заполнить прошлое</small></span>${icon('caret-right')}</button>
      <button class="line" data-a="csv">${icon('export')}<span class="t">Выгрузить таблицей</span>${icon('caret-right')}</button>
      <button class="line" data-a="log">${icon('magnifying-glass')}<span class="t">Журнал автоучёта</span>${icon('caret-right')}</button>
    </div>
    <p class="note" style="font-size:.8125rem">Версия ${esc(D.ver)}. ${I ? I.note : 'Траты хранятся на этом телефоне и в вашей копии Google, если она включена.'}</p>`;
  };
  s.draw();
  s.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const o = b.dataset.open, a = b.dataset.a;
    if (o === 'screen' && !reads()) { s.finish(); setup(); } else if (o) A.open(o);
    if (a === 'cats') { s.finish(); catsSheet(); }
    if (a === 'limit') { s.finish(); limitSheet(); }
    if (a === 'csv') csv();
    if (a === 'log') { s.finish(); logSheet(); }
    if (a === 'pdf') { s.finish(); const j = document.createElement('script'); j.src = 'import.js'; j.onload = () => pdfSheet(); if (window.pdfSheet) pdfSheet(); else document.head.append(j); }
  });
}
/**
 * Объясняет, что именно будет читать приложение, до того как открыть системную настройку.
 * Если человек вернулся, а учёт всё ещё выключен, подсказывает, что делать с серым переключателем:
 * так Android 13 и новее встречает приложения, установленные из файла.
 */
let sent = false;
function setup(again) {
  if (I) { I.setup(); return; }
  const s = sheet(D.perm.dead ? `<div class="sh"><h1 class="st">Автоучёт остановился</h1><i class="sp"></i>${X}</div>
    <p class="note">Телефон закрыл чтение экрана Kaspi, хотя переключатель остался включённым. Его нужно выключить и включить снова.</p>
    <ol class="steps"><li>Откройте «Скачанные приложения», там «Мои расходы»</li><li>Выключите и снова включите</li>${D.perm.auto ? '<li>Чтобы это не повторялось, разрешите автозапуск</li>' : ''}</ol>
    <div class="acts col"><button class="btn" data-ok>Открыть настройки</button>${D.perm.auto ? '<button class="lnk" data-auto>Разрешить автозапуск</button>' : ''}</div>`
    : again ? `<div class="sh"><h1 class="st">Автоучёт ещё выключен</h1><i class="sp"></i>${X}</div>
    <p class="note">Если переключатель серый или телефон пишет, что доступ ограничен:</p>
    <ol class="steps"><li>Откройте страницу приложения кнопкой ниже</li><li>Нажмите ⋮ вверху справа и выберите «Разрешить доступ к ограниченным настройкам»</li><li>Вернитесь сюда и включите автоучёт ещё раз</li></ol>
    <div class="acts col"><button class="btn" data-ok>Включить автоучёт</button><button class="lnk" data-app>Страница приложения</button></div>`
    : `<div class="sh"><h1 class="st">Автоучёт Kaspi</h1><i class="sp"></i>${X}</div>
    <p class="note">О платежах по QR, переводах и оплате услуг Kaspi не присылает уведомлений. Поэтому приложение читает экран Kaspi в момент оплаты: <b>сумму, получателя и слова «платёж принят»</b>.</p>
    <p class="note">Другие приложения оно не читает, в Kaspi ничего не нажимает, данные никуда не отправляет. Выключить можно там же в любой момент.</p>
    <ol class="steps"><li>Откройте «Скачанные приложения», там «Мои расходы»</li><li>Включите и подтвердите предупреждение</li></ol>
    <div class="acts col"><button class="btn" data-ok>Открыть настройки</button><button class="lnk" data-no>Буду записывать сам</button></div>`, { label: 'Автоучёт' });
  s.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('ok' in b.dataset) { sent = true; s.finish(); setting('manual', 0); A.allowNotify(); A.open('screen'); }
    if ('app' in b.dataset) { sent = true; s.finish(); A.open('app'); }
    if ('auto' in b.dataset) { s.finish(); A.open('auto'); }
    if ('no' in b.dataset) { setting('manual', 1); s.finish(); drawFeed(); }
  });
}
function logSheet() {
  let l = []; try { l = JSON.parse(A.trace()); } catch (e) {}
  const s = sheet(`<div class="sh"><h1 class="st">Журнал автоучёта</h1><i class="sp"></i>${X}</div>
    <p class="note">${I ? 'Какие уведомления пришли от команды и что из них записано' : 'Что приложение увидело в Kaspi во время последних оплат'}. Имена сокращены, номера скрыты. Если какая-то оплата не поймалась, скопируйте журнал и отправьте разработчику.</p>
    <div class="acts"><button class="btn" data-copy ${l.length ? '' : 'disabled'}>Скопировать</button></div>
    ${l.slice().reverse().map(x => `<div class="trace">${esc(dayName(key(new Date(x.t)), false) + ' ' + clock(x.t))} · ${esc(x.r)}\n${esc(x.s)}</div>`).join('') || '<p class="empty">Пока пусто.</p>'}`, { label: 'Журнал' });
  s.addEventListener('click', e => { if (e.target.closest('[data-copy]')) { A.copy(l.map(x => new Date(x.t).toLocaleString('ru-RU') + ' [' + x.r + '] ' + x.s).join('\n')); toast('Скопировано'); } });
}
function csv() {
  const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const l = spends().sort((a, b) => a.t - b.t).map(t => [t.d.split('-').reverse().join('.'), String(t.a / 100).replace('.', ','), q(cat(t.c)?.n || ''), q(t.w), q(t.n), q(kind(t)[0]), t.x ? 'не трата' : ''].join(';'));
  A.share('Мои расходы.csv', '\ufeffДата;Сумма;На что;Кому;Комментарий;Вид;Пометка\r\n' + l.join('\r\n'));
}

/* ---------- переезд с версий 1.x ---------- */
const WAS = { 'Продукты': 'food', 'Кафе и рестораны': 'cafe', 'Доставка еды': 'delivery', 'Транспорт и такси': 'taxi', 'Покупки и одежда': 'clothes', 'Связь и интернет': 'phone', 'Подписки': 'subs',
  'Здоровье': 'health', 'Коммуналка': 'home', 'Учёба': 'study', 'Развлечения': 'fun', 'Переводы': 'friends', 'Другое': 'other' };
const WAS_ICON = { 'Бензин и авто': 'gas-pump', 'Техника': 'laptop', 'Красота': 'scissors', 'Наличные': 'money' };
function moveIn(old) {
  const read = (s, d) => { try { return JSON.parse(s) || d; } catch (e) { return d; } };
  const page = read(old.page, {}), set = page.settings || {}, rows = Object.values(page.tx || {}), ids = new Set(rows.map(t => t.id));
  for (const t of read(old.push, [])) if (!ids.has(t.id)) rows.push(t);
  const to = n => WAS[n] && cat(WAS[n]) ? WAS[n] : WAS_ICON[n] ? named(n, WAS_ICON[n]) : 'other';
  const out = [];
  for (const t of rows) {
    if (t.src === 'demo' || t.dup || !(t.s < 0) || !(t.a > 0) || /^ТЕСТ/.test(t.m || '')) continue;
    const told = t.asked || t.note || t.src === 'pdf' || t.src === 'hand', app = t.src === 'app';
    out.push({ id: t.id, t: t.t || date(t.d).getTime(), d: t.d, a: Math.round(t.a * 100), s: -1, k: t.src === 'hand' ? 'hand' : app && /qr/i.test(t.m) ? 'qr' : app && /плат/i.test(t.m) ? 'payment' : t.k === 'purchase' ? 'card' : t.k || 'other',
      w: app ? '' : t.m || '', c: told ? to(t.c) : '', n: t.note || '', src: t.src || 'push', x: 0, u: Date.now() });
  }
  if (out.length) A.saveAll(JSON.stringify(out));
  for (const [k, n] of Object.entries(set.rules || {})) if (who(k) && n !== 'Доход') { D.rules[who(k)] = to(n); A.rule(who(k), to(n)); }
  if (+set.limit > 0 && !D.set.limit) setting('limit', Math.round(set.limit * 100));
  A.oldDone();
}

/* ---------- обязательное обновление ---------- */
let gateBox = null, gateOff = false, gateFails = 0;
function gate(u) {
  if (!u) { if (gateBox) { gateBox.finish(); gateBox = null; } return; }
  if (gateBox || gateOff) return;
  // Начатый ответ «на что?» не прерываем: сначала он, потом обновление.
  if (stack.length) { D.upd = u; return; }
  D.upd = null;
  gateBox = sheet(`<span class="ver">${esc(u.name)}</span><h1>Вышла новая версия</h1><ul>${(u.what || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul><i class="sp"></i>
    <p class="err" role="alert"></p><button class="btn" data-up>Обновить</button><button class="lnk" data-off hidden>Войти без обновления</button>`, { cls: 'gate', lock: true, label: 'Обновление' });
  gateBox.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('off' in b.dataset) { gateOff = true; gate(null); return; }
    b.disabled = true; b.textContent = 'Обновляю…'; $('.err', gateBox).textContent = ''; A.update();
  });
}
function gateState(d) {
  if (!gateBox) return;
  const b = $('.btn', gateBox);
  if (d.p !== undefined) b.style.setProperty('--p', d.p);
  if (d.err) {
    b.disabled = false; b.textContent = 'Обновить'; b.style.setProperty('--p', 0);
    $('.err', gateBox).textContent = d.err;
    if (d.enter || ++gateFails > 1) $('[data-off]', gateBox).hidden = false;       // если обновиться не выходит, не запираем
  }
}

/* ---------- запуск ---------- */
function drawAll() { drawFeed(); drawStats(); if (setOpen) setOpen.draw(); }
/** Когда закрылся последний лист, показывается то, что ждало: обновление. */
window.onSheets = () => { if (!stack.length && D.upd) gate(D.upd); };
function reload() {
  load();
  if (D.old) { moveIn(D.old); load(); }
  const now = today(); if (!V.m) V.m = now.slice(0, 7); if (!V.k) V.k = PER[V.per].of(now);
  drawAll();
  if (stack.length) return;
  if (D.upd) gate(D.upd);
  else if (D.pay && D.pay.none) { const p = D.pay; D.pay = null; toast('Оплату не увидел', () => paySheet(p), 'Записать'); }
  else if (D.pay) { const p = D.pay; D.pay = null; A.payDone(); paySheet(p); }
  else if (D.ask) { const t = D.tx.get(D.ask); A.askDone(); if (t) askSheet(t, open(t) ? 'ask' : 'edit', { done: drawAll }); }
  else if (!D.perm.screen && sent) { sent = false; setup(true); }
  else if (!D.perm.screen && !D.set.manual && !D.set.hello) { setting('hello', 1); setup(); }
  if (reads() && (sent || !D.set.had)) { sent = false; setting('had', 1); toast('Автоучёт включён'); }
}
/** Оплата началась отсюда, но подтверждения на экране Kaspi не нашлось: спросить самим. */
function paySheet(p) {
  askSheet(caught(p), 'new', { title: p.a ? 'Оплата прошла?' : p.f ? `Сколько ушло в тенге?<small>В уведомлении ${esc(p.f)}</small>` : 'Сколько ушло?', done: t => { A.paid(t.k, p.a || 0); drawAll(); } });
}
function signNext(l) {
  if (l.length) askSheet(l[0], 'ask', { left: l.length - 1, done: drawAll, close: how => how === 'next' && signNext(l.slice(1)) });
}
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b || b.closest('dialog')) return;
  const d = b.dataset;
  if (d.go) A.go(d.go);
  else if (d.tab) $('#pages').scrollTo({ left: d.tab * $('#pages').clientWidth, behavior: 'smooth' });
  else if (d.t) askSheet(D.tx.get(d.t), 'edit', { done: drawAll });
  else if ('months' in d) monthsSheet();
  else if ('todo' in d) signNext(spends().filter(open).sort((x, y) => y.t - x.t));
  else if ('setup' in d) setup();
  else if (d.per) { V.per = d.per; V.k = PER[d.per].of(today()); drawStats(); }
  else if (d.step) { V.k = PER[V.per].step(V.k, +d.step); drawStats(); }
  else if ('cat' in d) { const c = cat(d.cat); groupSheet(c ? c.n : 'Без подписи', c ? c.i : 'question', 'cat', t => c ? t.c === d.cat : !cat(t.c), c ? () => catSheet(c, drawAll) : null); }
  else if (d.who) groupSheet($('.t', b).firstChild.data, 'user', 'who', t => who(t.w) === d.who);
  else if (b.id === 'plus') askSheet({ id: uid(), t: Date.now(), d: today(), a: 0, s: -1, k: 'hand', w: '', c: '', n: '', src: 'hand', x: 0 }, 'new', { done: drawAll });
  else if (b.id === 'gear') settings();
});
$('#pages').addEventListener('scroll', e => { const i = Math.round(e.target.scrollLeft / e.target.clientWidth); $$('.tab').forEach((t, n) => t.setAttribute('aria-selected', n === i)); V.page = i; }, { passive: true });

window.onNative = (type, d) => {
  if (type === 'resume') reload();
  else if (type === 'update') gate(d);
  else if (type === 'progress') gateState(d);
  else if (type === 'insets') insets(d);
  else if (type === 'back') {
    const s = stack[stack.length - 1];
    if (s) { if (s !== gateBox) s.finish(); else A.leave(); }
    else if (V.page) $('#pages').scrollTo({ left: 0, behavior: 'smooth' });
    else if (V.m !== today().slice(0, 7)) { V.m = today().slice(0, 7); drawFeed(); }
    else A.leave();
  }
};
reload();
A.ready();
