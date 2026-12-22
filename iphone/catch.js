'use strict';
/**
 * Текст уведомления об оплате → сумма, место, вид. Чистый код без телефона: его читают и страница, и фоновый обработчик,
 * и проверка в tools. Слова, которыми пишет Kaspi, нигде не опубликованы, поэтому разбор терпимый, но рекламу «от 990 ₸» не берёт.
 */
self.Catch = (() => {
  const re = (s, f = 'iu') => new RegExp(s, f);
  const NUM = "(\\d{1,3}(?:[ ,.'’]\\d{3})+(?!\\d)(?:[.,]\\d{1,2}(?!\\d))?|\\d+(?:[.,]\\d{1,2}(?!\\d))?)";
  const NOT = "(?<![\\d.,:*•№#'’+-])";                                      // хвост карты, время и телефон — не сумма
  const TENGE = '(?:₸|〒|тг(?!\\p{L})\\.?|тнг(?!\\p{L})|тенге|теңге|kzt(?!\\p{L})|[tт](?![\\p{L}\\d]))';
  const AFTER = re(NOT + NUM + ' ?' + TENGE, 'giu'), BEFORE = re('(?:₸|〒|kzt|тенге) ?' + NUM + '(?!\\d)', 'giu');
  const OTHER = '(?:[$€£¥₽₺₴₾]|us\\$|usd|eur|rub|rur|gbp|try|aed|cny|uzs|kgs|thb|gel|руб(?:\\.|ля|лей|ль)?)(?!\\p{L})';
  const FOREIGN = [re(NOT + NUM + ' ?' + OTHER), re('(?<!\\p{L})(?:[$€£¥₽₺₴₾]|usd|eur|rub|rur|gbp|try|aed|cny|uzs|kgs|thb|gel) ?' + NUM)];
  const BARE = re('^' + NUM + '$');

  const SECRET = re('код подтвержд|никому не|ваш код|код для|одноразов|растау коды|ешкімге|verification|one-time');
  const FAILED = re('отклон|недостаточно|не прош|не выполн|не удалось|не принят|отказ|қате|бас тарт|қабылданбады|declined|insufficient|failed');
  const REFUND = re('возврат|возвращ|отмен[ае]|қайтар|refund|reversal');
  const INCOME = re('пополнен|поступ|зачисл|получен|вам перев|вам отправ|перевод[\\d ₸.,:]*от |толықт|түсті|received');
  const BONUS = re('к[эе]шб[эе]к|cashback|бонус');
  const SPEND = re('покупк|оплат|оплач|списан|платеж|сатып ал|төле|purchase|payment|paid|spent|алақан|alaqan');
  const TRANSFER = re('перевод|перевели|аударым|transfer');
  const CASH = re('снят|банкомат|наличн|қолма-қол|atm(?!\\p{L})');
  const PALM = re('алақан|алакан|alaqan|ладон');
  const AD = re('акци[яи]|скидк|скидо|одобрен|рассрочк|кредит|розыгрыш|выигра|успей|только сегодня|подарк|промокод|бесплатн|жеңілдік|несие');
  const BILL = re('к оплате|нужно оплатить|оплатите|не оплачен|счет на оплату|выстав|просит|запрос');          // счёт ещё не оплачен
  const DIRECT = re('(?:покупка|оплата|оплачено|списание|списано|плат[её]ж|перевод|снятие(?: наличных)?|сатып алу|төлем)(?: на сумму)?[: ]+' + NUM + ' ?' + TENGE);
  const FROM = re('(?:^| )(?:от|до|за|по|всего|только|свыше|более|на)$');
  const BALANCE = re('(?:доступн|остаток|остал|баланс(?!а)|қалды|қалдық|дост\\.|available|balance).*$');
  const LEAD = re('^(?:kaspi\\.kz|kaspi gold|kaspi pay|kaspi|wallet|кошел[её]к|apple pay)[\\s:.,·—–-]*');
  const VERB = re('(?<!\\p{L})(?:покупка|оплата|оплачено|списание|списано|плат[её]ж|перевод|снятие(?: наличных)?|сатып алу|төлем|вы оплатили|вы заплатили|оплатили|успешно|на сумму|purchase|payment|kaspi(?= (?:алақан|alaqan))|төленді|арқылы|по|через|алақаном|алақан|алакан|alaqan|ладонью|ладони)(?!\\p{L})[\\s:.]*', 'giu');
  const START = re('^(?:' + VERB.source + ')+');
  const GENERIC = re('^(?:kaspi(?:\\.kz| gold| bank| pay| red| алақан| alaqan)?|wallet|кошел[её]к|apple ?pay|уведомление|notification|покупка|оплата|оплачено|списание|плат[её]ж|перевод|операция|успешно|карта|kz|gold|visa|mastercard|debit|credit|transaction|транзакция)?$');
  const PLACE = '(?:в|у|на|от|для|at|to)';
  const WALLET = re('wallet|кошел|passbook|apple ?pay|transaction|транзакц');

  /** Один вид пробелов, без невидимых знаков, которыми iOS обрамляет суммы. */
  const clean = s => String(s ?? '').replace(/[\u200b\u200e\u200f\ufeff\u00ad\u2060\u2066-\u2069\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim();
  function value(s) {
    s = s.replace(/[ '’]/g, '');
    const f = s.match(/[.,](\d{1,2})$/), w = (f ? s.slice(0, f.index) : s).replace(/[.,]/g, '');
    return w.length > 10 ? 0 : +w * 100 + (f ? +f[1].padEnd(2, '0') : 0);
  }
  /** Первая сумма в тенге: где стоит и сколько. */
  function amount(s) {
    for (const r of [AFTER, BEFORE]) for (const m of s.matchAll(r)) { const a = value(m[1]); if (a) return { a, from: m.index, to: m.index + m[0].length }; }
    return null;
  }
  const foreign = s => { for (const r of FOREIGN) { const m = s.match(r); if (m && value(m[1])) return m[0].trim(); } return ''; };
  /** Без знаков по краям, но с точкой у инициала: «Айгерим К.» */
  function tidy(s) {
    s = s.replace(/^[\s,.:;·|/—–-]+|[\s,:;·|/—–-]+$/g, '');
    s = s.split(/(?<=\p{L}{2}|\d|\))\. /u)[0];                                 // дальше уже другое предложение
    s = /\.$/.test(s) && !/(?:^|\s)\p{Lu}\.$/u.test(s) ? s.slice(0, -1) : s;
    return s.slice(0, 60).trim();
  }
  /** «в Magnum» → «Magnum», одинокий предлог — ничего. */
  const place = s => tidy(s.replace(/\s+/g, ' ').trim().replace(re('^' + PLACE + '(?:\\s+|$)'), '').replace(re('(?:^|\\s)' + PLACE + '$'), ''));
  const generic = s => GENERIC.test(s.replace(/[*•·.\d]{2,}|\d+/g, ' ').replace(/[\s,.:;·—–-]+$/, '').replace(/\s+/g, ' ').trim());

  /**
   * m: { app, title, sub, body } — что прислала команда на айфоне. Не всё бывает заполнено.
   * Ответ: { a, w, k, src } — трата; a = 0 и f — сумма не в тенге или не названа, её спросит приложение; { no: почему } — не трата.
   */
  function parse(m) {
    const app = clean(m.app), lines = [m.title, m.sub, ...String(m.body ?? '').split(/[\r\n]+/)].map(clean).filter(Boolean);
    const all = lines.join(' ').replace(/ё/g, 'е').replace(/Ё/g, 'Е');
    if (!all) return { no: 'пусто' };
    if (SECRET.test(all)) return { no: 'код', hide: true };
    if (FAILED.test(all)) return { no: 'оплата не прошла' };
    const cut = lines.map(s => s.replace(LEAD, '').replace(BALANCE, '').trim());
    let at = -1, sum = null;
    for (let i = 0; i < cut.length && !sum; i++) if ((sum = amount(cut[i]))) at = i;
    // «Кошелёк» передаёт место и сумму по отдельности, сумма бывает и просто числом.
    const last = cut[cut.length - 1], bare = !sum && cut.length > 1 && BARE.test(last) ? value(last.match(BARE)[1]) : 0;
    if (bare) { sum = { a: bare, from: 0, to: last.length }; at = cut.length - 1; }
    const says = SPEND.test(all) || TRANSFER.test(all) || CASH.test(all);
    const wallet = WALLET.test(app) || (!/kaspi/i.test(app) && !says && !/kaspi/i.test(all) && cut.length > 1 && cut.length < 5);

    let line = '', w = '';
    if (sum) {
      line = cut[at];
      const before = line.slice(0, sum.from).trim();
      if (REFUND.test(all) || ((INCOME.test(all) || BONUS.test(all)) && !SPEND.test(all))) return { no: 'деньги пришли', a: sum.a };
      if (!wallet) {
        if (BILL.test(all) && !DIRECT.test(line)) return { no: 'счёт ещё не оплачен', a: sum.a };
        if (AD.test(all) && !DIRECT.test(line)) return { no: 'похоже на рекламу', a: sum.a };
        if (!says && (FROM.test(before) || /[!?%]/.test(all) || all.length > 140)) return { no: 'похоже на рекламу', a: sum.a };
      }
      w = place(line.slice(sum.to).replace(/^[\s,.:;·—–-]+/, '').replace(START, ''));
      if (generic(w)) w = place(before.replace(VERB, ' '));
    }
    const f = sum ? '' : foreign(all);
    if (!sum && !(f && (says || wallet)) && !(wallet && lines.length && WALLET.test(app))) return { no: 'суммы нет' };
    if (generic(w)) w = cut.map((s, i) => i === at ? '' : place(s.replace(VERB, ' ').replace(f || '\0', ''))).find(s => s && !generic(s)) || '';
    const k = PALM.test(all) ? 'palm' : CASH.test(all) ? 'cash' : TRANSFER.test(all) && !wallet ? 'transfer' : wallet ? 'apple' : 'card';
    return { a: sum ? sum.a : 0, w, k, src: wallet ? 'wallet' : /kaspi/i.test(app + ' ' + all) || says ? 'kaspi' : 'note', f };
  }

  /** Для журнала: слова остаются, а остаток на карте, номера и фамилии нет. */
  function mask(s, keep = 0) {
    const rest = x => x.replace(/\+?\d[\d ()*•-]{5,}\d|[*•]+ ?\d{4}|\d{5,}/g, '…').replace(/(\p{Lu}\p{Ll})\p{Ll}+(?=(?: \p{Lu}[\p{L}'’-]*)? \p{Lu}\.)/gu, '$1…');
    s = clean(s);
    const found = [...s.matchAll(AFTER), ...s.matchAll(BEFORE)].sort((a, b) => a.index - b.index);
    let out = '', from = 0;
    for (const m of found) {
      if (m.index < from) continue;
      out += rest(s.slice(from, m.index)) + (value(m[1]) === keep && keep ? m[0] : '… ₸');
      from = m.index + m[0].length;
    }
    return out + rest(s.slice(from));
  }

  /* ---------- чек, которым поделились из Kaspi ---------- */
  /**
   * Чек — это файл или картинка, команда достаёт из него слова. Как он выглядит, Kaspi нигде не описывает, а порядок слов в PDF бывает любым:
   * «Продавец Magnum» в одной строке, значение строкой ниже или сначала все названия полей и только потом все значения.
   */
  const FIELD = [
    ['skip', 'фио (?:покупателя|плательщика|отправителя)|покупатель|плательщик|отправитель|откуда|от кого|иин.*|бин.*|жсн.*|бсн.*|адрес|город|касса|кассир|карта.*|номер карты|(?:номер )?телефона?|(?:лицевой |номер )?счета?|способ оплаты|оплачено с|статус|сообщение|комментарий|начислено.*|бонус\\p{L}*|тип операции|мекенжай|қала|төлеуші|жіберуші|сатып алушы'],
    ['who', 'продавец|магазин|торговая точка|поставщик(?: услуг)?|(?:фио )?получател[ья]|кому|куда|наименование(?: продавца| услуги| поставщика)?|услуга|название(?: \\p{L}+)?|сатушы|алушы|кімге|қызмет'],
    ['no', '(?:№|номер) ?(?:чека|квитанции|операции|документа|транзакции)|чек ?№|квитанция ?№|(?:чек|түбіртек) нөмірі'],
    ['time', 'дата(?: и время)?(?: \\p{L}+)?|время(?: \\p{L}+)?|күні(?: мен уақыты)?|уақыты'],
    ['total', 'итого(?: \\p{L}+)*|всего(?: \\p{L}+)*|списано|сумма списания|барлығы'],
    ['sum', 'сумма(?: (?:платежа|перевода|покупки|оплаты|чека|операции))?|к оплате|(?:төлем |аударым )?сомасы|сома'],
    ['fee', 'комиссия(?: \\p{L}+)?|комиссиясы'],
  ].map(([k, s]) => [k, re('^(?:' + s + ')(?=[\\s:№]|$)[\\s:]*')]);
  const PAID = re('(?:плат[её]ж|перевод|покупка|оплата|операция|төлем|аударым|сатып алу)\\p{L}*(?: \\p{L}+)?? (?:успешно |сәтті )?(?:соверш|принят|выполн|исполн|проведен|прош|отправлен|зачислен|қабылдан|орындал|жасал|жіберіл|өтт)|спасибо за (?:покупку|оплату)|сч[её]т оплачен');
  const LISTING = re('^(?:выписка|statement|үзінді)|(?:^| )выписка(?: |$)'), LISTED = /^\d{2}\.\d{2}\.\d{2,4}\s*[+−–-]\s*\d/;
  const NOISE = re('^(?:(?:ао |ақ )?[«"]?kaspi(?:\\.kz| gold| bank| pay| qr|»|")*|чек.*|квитанция.*|түбіртек.*|.*фискальн.*|спасибо.*|рахмет.*|поделиться|готово|назад|закрыть|[\\d\\s.,:/№#*•()+-]*)$');
  const WHEN = /(\d{2})\.(\d{2})\.(\d{4}|\d{2})(?!\d)(?:[^\d\n]{0,12}(\d{1,2}):(\d{2})(?::(\d{2}))?)?/;

  /** Строки чека → [поле, значение]. Поле без значения берёт его из строк ниже, несколько таких полей подряд — по порядку. */
  function fields(lines) {
    const label = s => { for (const [k, r] of FIELD) { const m = s.match(r); if (m) return [k, s.slice(m[0].length).trim()]; } return null; };
    const l = lines.map(label), out = [];
    for (let i = 0; i < l.length; i++) {
      if (!l[i]) continue;
      if (l[i][1]) { out.push([...l[i], i]); continue; }
      let n = i; while (l[n] && !l[n][1]) n++;
      for (let j = i; j < n; j++) { const at = n + j - i; if (at < lines.length && !l[at]) out.push([l[j][0], lines[at], at]); }
      i = n - 1;
    }
    return out;
  }
  /** Время чека на часах телефона: и Kaspi, и телефон живут по времени Казахстана. Из будущего и слишком старое не берём. */
  function moment(all, now) {
    const m = all.match(WHEN); if (!m) return now;
    const y = +m[3] < 100 ? 2000 + +m[3] : +m[3], t = new Date(y, m[2] - 1, +m[1], ...m[4] ? [+m[4], +m[5], +(m[6] || 0)] : [12, 0, 0]).getTime(), d = new Date(now);
    if (!m[4] && d.getFullYear() === y && d.getMonth() === m[2] - 1 && d.getDate() === +m[1]) return now;
    return t > now ? now : now - t > 800 * 864e5 ? now : t;
  }
  /** Ответ тот же, что у parse, и ещё время чека t и его номер id: по номеру один чек дважды не запишется. */
  function receipt(text, now = Date.now()) {
    const lines = String(text ?? '').split(/[\r\n]+/).map(clean).filter(Boolean), all = lines.join('\n').replace(/ё/g, 'е').replace(/Ё/g, 'Е');
    if (!lines.length) return { no: 'в чеке нет текста' };
    if (lines.slice(0, 4).some(s => LISTING.test(s)) || lines.filter(s => LISTED.test(s)).length > 1) return { no: 'это выписка, а не чек. Её загружают в настройках приложения' };
    if (FAILED.test(all)) return { no: 'оплата не прошла' };
    if (re('вам перев|поступлен|пополнение (?:kaspi|каспи|карты|сч[её]та)|входящ').test(all)) return { no: 'деньги пришли' };
    const f = fields(lines), of = k => f.filter(x => x[0] === k), sum = s => { const m = amount(s); return m ? m.a : BARE.test(s) ? value(s.match(BARE)[1]) : 0; };
    const busy = new Set(f.filter(x => x[0] === 'fee' || x[0] === 'skip').map(x => x[2])), money = i => i >= 0 && i < lines.length && !busy.has(i) && amount(lines[i]) ? amount(lines[i]).a : 0;
    const paid = lines.findIndex(s => PAID.test(s)), first = l => l.map(x => sum(x[1])).find(Boolean) || 0;
    let a = 0, at = -9;                                                     // at: строка с большой суммой, рядом с ней Kaspi пишет, кому заплатили
    const big = l => { for (const i of l) if (!a && (a = money(i))) at = i; };
    if (paid >= 0) big([paid, paid + 1, paid + 2, paid + 3, paid - 1, paid - 2]);
    a = a || first(of('sum')); big(lines.keys());
    const total = first(of('total')), fee = first(of('fee'));
    a = total > a ? total : a + (total ? 0 : fee);
    if (!a) return { no: 'в чеке не нашлось суммы' };
    const name = s => { const n = tidy(s.replace(/[*•xх]{1,4} ?\d{4}|\+?\d[\d ()-]{8,}\d/gi, ' ')); return n && !amount(s) && !NOISE.test(n) && !generic(n) && !PAID.test(n) ? n : ''; };
    const taken = new Set(f.map(x => x[2])), fielded = new Set([...lines.keys()].filter(i => FIELD.some(([, r]) => r.test(lines[i]))));
    const w = of('who').map(x => name(x[1])).find(Boolean) || [...lines.slice(0, paid >= 0 ? paid : 3).keys(), at + 1, at - 1].filter(i => lines[i] && !taken.has(i) && !fielded.has(i)).map(i => name(lines[i])).find(Boolean) || '';
    const id = (all.match(/QR ?\d{6,}/i) || [])[0] || (of('no').map(x => x[1].match(/[A-ZА-Я]{0,4}[\d-]{5,}/i)).find(Boolean) || [])[0] || '';
    const says = paid >= 0 ? lines[paid] : all, k = /^QR/i.test(id) ? 'qr' : re('перевод|аударым').test(says) ? 'transfer' : re('покупк|сатып|продавец|сатушы').test(says + ' ' + all) ? 'qr' : 'payment';
    return { a, w, k, src: 'check', f: '', t: moment(all, now), id: id.replace(/[^\p{L}\d]/gu, '').toUpperCase() };
  }

  /** Тот же ключ места, что в core.js: по нему запоминается, на что это обычно. */
  const who = w => (w || '').toLowerCase().replace(/[^\p{L}\s]+/gu, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');

  /** Что прислала команда: текст уведомления, а с Apple Pay до iOS 27 — ещё место и сумма. Чек из «Поделиться» начинается со слова «#чек». */
  function unpack(m) {
    const s = x => String(x ?? ''), pay = s(m.merchant) || s(m.amount), paper = s(m.text).match(/^#чек\s*/);
    if (paper) return { app: 'чек', title: '', sub: '', body: s(m.text).slice(paper[0].length), paper: true };
    return { app: pay ? 'Wallet' : '', title: s(m.merchant), sub: '', body: [s(m.text), s(m.amount)].filter(Boolean).join('\n') };
  }

  return { parse, receipt, mask, who, unpack, clean, amount };
})();
