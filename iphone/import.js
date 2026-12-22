'use strict';
/* Выписка Kaspi Gold в PDF: чтобы сразу увидеть прошлые месяцы. Файл читается на телефоне. */
const lib = () => lib.p = lib.p || ['lib/pdf.js', 'lib/pdf.worker.js'].reduce((p, src) => p.then(() => new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('нет ' + src)); document.head.append(s);
})), Promise.resolve()).then(() => { pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.js'; return pdfjsLib; });

async function pdfLines(buf) {
  const doc = await (await lib()).getDocument({ data: buf, isEvalSupported: false }).promise, lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const text = await (await doc.getPage(p)).getTextContent(), rows = [];
    for (const it of text.items) {
      if (!it.str || !it.str.trim()) continue;
      const x = it.transform[4], y = it.transform[5];
      let r = rows.find(q => Math.abs(q.y - y) < 3);
      if (!r) rows.push(r = { y, items: [] });
      r.items.push({ x, s: it.str });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) lines.push(r.items.sort((a, b) => a.x - b.x).map(i => i.s).join(' ').replace(/\s+/g, ' ').trim());
  }
  return lines;
}

const ROW = /^(\d{2})\.(\d{2})\.(\d{2,4})\s*([+\-−–])\s*([\d\s\u00a0\u202f]+(?:[.,]\d{1,2})?)\s*(?:₸|т|T|KZT|тг)?\s+(\S+)\s*(.*)$/i;
const HEAD = /выписк|statement|дата\s|сумма|операц|детал|остаток|баланс|итого|страниц|page|kaspi gold|kaspi bank|сформирован|номер|карт[аы]|iban|kz\d{2}|клиент|период/i;
function parseLines(lines) {
  const out = []; let last = null;
  for (const l of lines) {
    const m = l.match(ROW);
    if (m) {
      const a = Math.round(parseFloat(m[5].replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')) * 100), op = m[6].toLowerCase();
      if (!a) { last = null; continue; }
      out.push(last = { d: (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2] + '-' + m[1], s: m[4] === '+' ? 1 : -1, a, w: (m[7] || m[6]).trim(),
        k: /перевод|transfer|аудар/.test(op) ? 'transfer' : /снят|withdraw|шешу|алу/.test(op) ? 'cash' : /покуп|purchase|сатып|оплат|payment|төлем/.test(op) ? 'card' : 'other' });
    } else if (last && l.length < 70 && !HEAD.test(l) && !/\d{2}\.\d{2}\.\d{2}/.test(l)) last.w = (last.w + ' ' + l).trim();
    else last = null;
  }
  return out;
}

const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
/** Добавляет новое; то, что уже поймано само или загружено раньше, не удваивает. */
function addRows(rows) {
  const seen = {}, out = [], mine = spends().filter(t => t.src !== 'pdf'), taken = new Set();
  for (const r of rows) {
    if (r.s > 0) continue;
    // Тот же ключ, что в версиях 1.x: повторная загрузка узнаёт старые строки.
    const base = r.d + '|-1|' + (r.a / 100).toFixed(2) + '|' + r.w.toLowerCase().replace(/\s+/g, ' '), id = hash(base + '|' + (seen[base] = (seen[base] || 0) + 1));
    if (D.tx.has(id)) continue;
    const twin = mine.find(t => !taken.has(t.id) && t.a === r.a && Math.abs(date(t.d) - date(r.d)) <= 864e5 * 1.5);
    if (twin) { taken.add(twin.id); if (!twin.w) { twin.w = r.w; A.saveTx(JSON.stringify({ id: twin.id, w: r.w })); } continue; }
    const t = { id, t: date(r.d).getTime(), d: r.d, a: r.a, s: -1, k: r.k, w: r.w, c: '', n: '', src: 'pdf', x: 0, u: Date.now() };
    t.c = suggest(t) || (r.k === 'transfer' ? named('Переводы', 'arrows-left-right') : r.k === 'cash' ? named('Наличные', 'money') : 'other');
    D.tx.set(id, t); out.push(t);
  }
  if (out.length) A.saveAll(JSON.stringify(out));
  return out;
}

function pdfSheet() {
  const s = sheet(`<div class="sh"><h1 class="st">Выписка Kaspi</h1><i class="sp"></i>${X}</div>
    <p class="note">В Kaspi откройте <b>Мой Банк, Kaspi Gold, Выписка</b> и сохраните PDF. Приложение прочитает его здесь, на телефоне, и разложит траты по категориям.</p>
    <p class="note" role="status"></p>
    <div class="acts"><label class="btn pickf">Выбрать PDF<input type="file" accept="application/pdf" multiple></label></div>`, { label: 'Выписка' });
  const say = t => { $('[role=status]', s).textContent = t; };
  $('input', s).addEventListener('change', async e => {
    const files = [...e.target.files]; if (!files.length) return;
    say('Читаю…');
    try {
      let found = 0; const added = [];
      for (const f of files) { const r = parseLines(await pdfLines(await f.arrayBuffer())); found += r.filter(x => x.s < 0).length; added.push(...addRows(r)); }
      if (!found) { say('В файле не нашлось трат. Это точно выписка по Kaspi Gold?'); return; }
      drawAll();
      if (!added.length) { say('Все траты из этого файла уже есть.'); return; }
      V.m = added.map(t => t.d).sort().pop().slice(0, 7); V.per = 'month'; V.k = V.m; drawAll();
      s.finish(); toast(`Добавлено ${added.length} ${plural(added.length, 'трата', 'траты', 'трат')}`);
    } catch (x) { A.oops('PDF: ' + (x && x.message)); say('Не получилось прочитать этот PDF.'); }
    e.target.value = '';
  });
}
