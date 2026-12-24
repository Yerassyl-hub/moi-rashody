'use strict';
/**
 * Текст уведомления об оплате → сумма, место, вид. Чистый код без телефона: его читают и страница, и фоновый обработчик,
 * и проверка в tools. Слова, которыми пишет Kaspi, нигде не опубликованы, поэтому разбор терпимый, но рекламу «от 990 ₸» не берёт.
 */
self.Catch = (() => {
  const re = (s, f = 'iu') => new RegExp(s, f);
  const NUM = "(\\d{1,3}(?:[ ,.'’]\\d{3})+(?!\\d)(?:[.,]\\d{1,2}(?!\\d))?|\\d+(?:[.,]\\d{1,2}(?!\\d))?)";
  const NOT = "(?<![\\d.,:*•№#'’]|[\\p{L}\\d][+−–-])";                       // хвост карты, время и телефон — не сумма
  const TENGE = '(?:₸|〒|тг(?!\\p{L})\\.?|тнг(?!\\p{L})|тенге|теңге|kzt(?!\\p{L})|[tт](?![\\p{L}\\d]))';
  const AFTER = re(NOT + NUM + ' ?' + TENGE, 'giu'), BEFORE = re('(?:₸|〒|kzt|тенге) ?' + NUM + '(?!\\d)', 'giu');
  const OTHER = '(?:[$€£¥₽₺₴₾]|us\\$|usd|eur|rub|rur|gbp|try|aed|cny|uzs|kgs|thb|gel|руб(?:\\.|ля|лей|ль)?)(?!\\p{L})';
  const FOREIGN = [re(NOT + NUM + ' ?' + OTHER), re('(?<!\\p{L})(?:[$€£¥₽₺₴₾]|usd|eur|rub|rur|gbp|try|aed|cny|uzs|kgs|thb|gel) ?' + NUM)];
  const BARE = re('^' + NUM + '$');

  const SECRET = re('код подтвержд|никому не|ваш код|код для|одноразов|растау коды|ешкімге|verification|one-time');
  const FAILED = re('отклон|недостаточно|не прош|не выполн|не удалось|не принят|отказ|қате|бас тарт|қабылданбады|declined|insufficient|failed');
  const REFUND = re('возврат|возвращ|отмен[ае]|қайтар|refund|reversal');
  const SPEND = re('покупк|оплат|оплач|списан|платеж|сатып ал|төле|purchase|payment|paid|spent|алақан|alaqan');
  const TRANSFER = re('перевод|перевели|аударым|transfer');
  const CASH = re('снят|банкомат|наличн|қолма-қол|atm(?!\\p{L})');
  const PALM = re('алақан|алакан|alaqan|ладон');
  const AD = re('акци[яи]|скидк|скидо|одобрен|рассрочк|кредит|розыгрыш|выигра|успей|только сегодня|подарк|промокод|бесплатн|жеңілдік|несие');
  const DIRECT = re('(?:покупка|оплата|оплачено|списание|списано|плат[её]ж|перевод|снятие(?: наличных)?|сатып алу|төлем)(?: на сумму)?[: ]+' + NUM + ' ?' + TENGE);
  const FROM = re('(?:^| )(?:от|до|за|по|всего|только|свыше|более|на)$');
  const BALANCE = re('(?:доступн|остаток|остал|баланс(?!а)|қалды|қалдық|қолжетімді|дост\\.|available|balance).*$');
  const LEFT = re('(?:доступн|остаток|остал|баланс(?!а)|қалды|қалдық|қолжетімді|дост\\.|available|balance)\\S*(?: [^\\s\\d]+){0,4}[: ]*' + NUM + ' ?' + TENGE);
  const LEAD = re('^(?:kaspi\\.kz|kaspi gold|kaspi pay|kaspi|wallet|кошел[её]к|apple pay)[\\s:.,·—–-]*');
  const SAID = re('(?<!\\p{L})(?:сообщение|комментарий|хабарлама): .*$');        // что написал сам отправитель
  const PLUS = /(?:^|[\s(,.:;·|])[+＋] ?$/, GIFT = re('бонус|к[эе]шб[эе]к|cashback');
  const NAME = /(?<![\p{L}«"'’-])\p{Lu}[\p{L}…'’-]+(?: \p{Lu}[\p{L}…'’-]+){0,2} \p{Lu}\.(?!\p{L})/u, FIRM = re('(?<!\\p{L})(?:ип|тоо|ао|жк|жшс|ip|too|llp)(?!\\p{L})');
  const VERB = re('(?<!\\p{L})(?:покупка|оплата|оплачено|списание|списано|плат[её]ж|перевод|снятие(?: наличных)?|сатып алу|төлем|вы оплатили|вы заплатили|оплатили|успешно|на сумму|purchase|payment|kaspi(?= (?:алақан|alaqan))|төленді|арқылы|по|через|алақаном|алақан|алакан|alaqan|ладонью|ладони)(?!\\p{L})[\\s:.]*', 'giu');
  const START = re('^(?:' + VERB.source + ')+');
  const GENERIC = re('^(?:kaspi(?:\\.kz| gold| bank| pay| red| алақан| alaqan)?|wallet|кошел[её]к|apple ?pay|уведомление|notification|покупка|оплата|оплачено|списание|плат[её]ж|перевод|операция|успешно|карта|карту другого банка|kz|gold|visa|mastercard|debit|credit|transaction|транзакция)?$');
  const PLACE = '(?:в|у|на|от|для|at|to)';
  const WALLET = re('wallet|кошел|passbook|apple ?pay|transaction|транзакц');

  /** Один вид пробелов, без невидимых знаков, которыми iOS обрамляет суммы. */
  const clean = s => String(s ?? '').replace(/[\u200b\u200e\u200f\ufeff\u00ad\u2060\u2066-\u2069\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim();
  function value(s) {
    s = s.replace(/[ '’]/g, '');
    const f = s.match(/[.,](\d{1,2})$/), w = (f ? s.slice(0, f.index) : s).replace(/[.,]/g, '');
    return w.length > 10 ? 0 : +w * 100 + (f ? +f[1].padEnd(2, '0') : 0);
  }
  /** Первая сумма в тенге: где стоит и сколько. С плюсом бывают бонусы, а в уведомлении — и сами деньги, тогда they: true. */
  function amount(s, signed) {
    for (const r of [AFTER, BEFORE]) for (const m of s.matchAll(r)) {
      const a = value(m[1]), from = m.index, to = from + m[0].length, plus = PLUS.test(s.slice(0, from));
      if (a && (!plus || signed && !GIFT.test(s.slice(Math.max(0, from - 25), to + 15)))) return { a, from, to, plus };
    }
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

  /* ---------- кому пошли деньги ---------- */
  /** Слова те же, что у Android (Push.java, раздел push в rules.json): совпадение сверяет catch.test.cjs. */
  const WORDS = {
    own: 'между своими сч|(?:на|пополнение) (?:kaspi )?депозит|өз шоттар',
    sure: [
      ['out', '(?<!\\p{L})(?:вы (?:успешно )?(?:перевели|отправили|оплатили|заплатили|купили|сняли|потратили|приобрели)(?!\\p{L})|исходящ|списан|(?:аудар|жібер|төле)(?:дыңыз|діңіз)|сатып алдыңыз)'],
      ['in', '(?<!\\p{L})(?:(?:вам(?: \\S+){0,3}? (?:перев|отправ|присл|пришл|пришел|поступ|зачисл|начисл|верн|внес|полож)|вы получили)(?!\\S*(?: \\S+){0,4}? (?:бонус|к[эе]шб|cashback|\\d+ ?б(?!\\p{L})))|(?:перевел|отправил|прислал|пополнил|вернул|скинул|закинул|зачислил|перечислил)(?:а|\\(а\\))?(?!\\p{L})|входящ|отправитель|от кого|от клиента|плательщик|сізге|аударым алдыңыз|(?:payment|transfer|money)(?: \\S+)? (?:received|from)|sent you)'],
      ['in', '(?<!ваш |ваша |ваши )(?<!\\p{L})(?:перевод|оплата|платеж|деньги|средства|сумма)(?: (?!бонус|к[эе]шб)[^\\s.!;]+){0,4}? (?:поступил|получен|зачислен|пришл|пришел|на ваш\\p{L}? (?:счет|карт|kaspi|gold))'],
      ['in', '(?:₸|〒|тг|тенге|теңге|kzt|перевод|пополнение|оплата|платеж)[^\\p{L}\\d]{0,6}(?<!\\p{L})от(?!\\p{L})[: ]+(?![\\d: ]|имени)'],
      ['out', '(?<!\\p{L})ваш\\p{L}* (?:перевод|платеж|оплат|покупк|заказ)|аударымыңыз|төлеміңіз|получатель|кому:'],
      ['out', 'перевод(?: \\S+){0,5}? (?:на (?:карт|номер|счет|телефон)|клиенту|в (?:\\S+ )?(?:банк|bank)|в (?:halyk|халык|бцк|bcc|jusan|жусан|alatau|алатау|forte|форте|freedom|фридом|bereke|береке|сбер|eurasian|евразийск|отбасы)|за границу|отправлен|выполнен|исполнен|совершен)'],
    ],
    in: 'пополн|поступ(?:ил|лен|ае|аю)|зачисл|получен|получил|внесен|внесли|внесение|пришл|пришел|начислен|возврат|возвращ|к[эе]шб[эе]к|cashback|бонус(?:ы|ов)|зарплат|стипенд|пенси|пособи|вознагражден|выплат(?!\\S* (?:по )?(?:кредит|рассрочк|займ))|жалақы|толықтыр|түсті|түсім|келді|кіріс|received|incoming|credited|deposited|refund|top(?:ped)?[ -]?up',
    out: 'покупк|оплат|оплач|платеж(?!и)|потрач|снят|сниман|сатып ал|төле|алақан|алакан|alaqan|purchase|payment|paid|spent|withdraw',
    service: '(?<!\\p{L})(?:onay|онай|beeline|билайн|activ|актив|kcell|tele2|теле2|altel|алтел|izi|steam|olx|kolesa|krisha|транспортн\\p{L}*|мобильной связи|баланса телефона)(?!\\p{L})',
    transfer: 'перевод|перевели|аударым|transfer',
    bill: 'к оплате|нужно оплатить|оплатите|не оплачен|счет на оплату|выстав|просит|запрос|төлеуге шот',
    remind: 'напомина|не забудьте|завтра|предстоящ|пополните|внесите|срок (?:оплаты|платежа)|дата платежа|ежемесячн\\S* платеж|просроч|задолженн|еске салу|ескерту|ұмытпаңыз',
    done: 'списан|(?<!не )оплачен|принят|исполнен|проведен|прошел|успешно|сәтті',
  };
  const W = { ...Object.fromEntries(Object.keys(WORDS).filter(k => k !== 'sure').map(k => [k, re(WORDS[k])])), sure: WORDS.sure.map(([to, r]) => [to === 'in' ? 1 : -1, re(r)]) };
  /**
   * to: 1 — пришли человеку, −1 — ушли от него, 0 — между его счетами. Решает то слово, которое стоит раньше: дальше бывают остаток, совет и реклама.
   * О переводах своим клиентам Kaspi отправителю уведомлений не присылает (guide.kaspi.kz, q12517), поэтому «Перевод 5 000 ₸ Айдос Б.» без других слов — это пришло,
   * но sure: false, и человек может поправить.
   */
  function came(text, plus) {
    const s = text.replace(/ё/g, 'е').replace(/Ё/g, 'Е'), at = r => { const i = s.search(r); return i < 0 ? Infinity : i; };
    if (W.own.test(s)) return { to: 0, sure: true };
    const said = W.sure.find(([, r]) => r.test(s)), i = at(W.in), o = at(W.out);
    if (said) return { to: said[0], sure: true };
    if (i < o) return { to: /^пополн/i.test(s.slice(i)) && W.service.test(s) ? -1 : 1, sure: true };
    if (o < Infinity) return { to: -1, sure: true };
    if (plus) return { to: 1, sure: true };
    return { to: W.transfer.test(s) || NAME.test(s) && !FIRM.test(s) ? 1 : -1, sure: false };
  }

  /**
   * m: { app, title, sub, body } — что прислала команда на айфоне. Не всё бывает заполнено.
   * Ответ: { a, w, k, src } — трата; a = 0 и f — сумма не в тенге или не названа, её спросит приложение; { no: почему } — не трата.
   * Если деньги пришли человеку, есть и got: true, а когда слов об этом не было — ещё maybe: трата, которую он запишет сам, если мы ошиблись.
   */
  function parse(m) {
    const app = clean(m.app), lines = [m.title, m.sub, ...String(m.body ?? '').split(/[\r\n]+/)].map(clean).filter(Boolean);
    const all = lines.join(' ').replace(/ё/g, 'е').replace(/Ё/g, 'Е');
    if (!all) return { no: 'пусто' };
    if (SECRET.test(all)) return { no: 'код', hide: true };
    if (FAILED.test(all)) return { no: 'оплата не прошла' };
    const whole = lines.map(s => s.replace(LEAD, '').replace(SAID, ''));
    let cut = whole.map(s => s.replace(BALANCE, '').trim()), at = -1, sum = null;
    const find = () => { for (let i = 0; i < cut.length && !sum; i++) if ((sum = amount(cut[i], true))) at = i; return sum; };
    if (!find() && lines.some(s => BALANCE.test(s))) { const l = whole.map(s => s.replace(LEFT, ' ').trim()); if (l.some(s => amount(s, true))) { cut = l; find(); } }      // остаток стоит раньше самой оплаты
    // «Кошелёк» передаёт место и сумму по отдельности, сумма бывает и просто числом.
    const last = cut[cut.length - 1], bare = !sum && cut.length > 1 && BARE.test(last) ? value(last.match(BARE)[1]) : 0;
    if (bare) { sum = { a: bare, from: 0, to: last.length }; at = cut.length - 1; }
    const says = SPEND.test(all) || TRANSFER.test(all) || CASH.test(all);
    const wallet = WALLET.test(app) || (!/kaspi/i.test(app) && !says && !/kaspi/i.test(all) && cut.length > 1 && cut.length < 5);

    const f = sum ? '' : foreign(cut.join(' ')), line = sum ? cut[at] : '', before = sum ? line.slice(0, sum.from).trim() : '';
    if (!sum && !(f && (says || wallet)) && !(wallet && lines.length && WALLET.test(app))) return { no: 'суммы нет' };
    let w = '';
    if (sum) {
      w = place(line.slice(sum.to).replace(/^[\s,.:;·—–-]+/, '').replace(START, ''));
      if (generic(w)) w = place(before.replace(VERB, ' '));
    }
    if (generic(w)) w = cut.map((s, i) => i === at ? '' : place(s.replace(VERB, ' ').replace(f || '\0', ''))).find(s => s && !generic(s)) || '';
    const k = PALM.test(all) ? 'palm' : CASH.test(all) ? 'cash' : TRANSFER.test(all) && !wallet ? 'transfer' : wallet ? 'apple' : 'card';
    const p = { a: sum ? sum.a : 0, w, k, src: wallet ? 'wallet' : /kaspi/i.test(app + ' ' + all) || says ? 'kaspi' : 'note', f };

    if (REFUND.test(all)) return { no: 'деньги вернулись', a: p.a, got: true, w: '' };
    if (WALLET.test(app)) return p;                                         // автоматизация Wallet бывает только об оплате
    if (sum && W.bill.test(all) && !DIRECT.test(line)) return { no: 'счёт ещё не оплачен', a: p.a };
    if (sum && !wallet) {
      if (W.remind.test(all) && !W.done.test(all)) return { no: 'напоминание об оплате', a: p.a };
      if (AD.test(all) && !DIRECT.test(line)) return { no: 'похоже на рекламу', a: p.a };
    }
    const say = cut.filter(Boolean).join('\n'), c = came(say, sum && sum.plus), from = (say.match(NAME) || [''])[0];
    if (!c.to) return { no: 'перевод между своими счетами', a: p.a };
    if (c.to > 0 && c.sure) return { no: 'деньги пришли', a: p.a, got: true, w: from };
    if (sum && !wallet && !says && (FROM.test(before) || /[!?%]/.test(all) || all.length > 140)) return { no: 'похоже на рекламу', a: p.a };
    return c.to > 0 ? { no: 'похоже, деньги пришли', a: p.a, got: true, w: from || p.w, maybe: { ...p, k: 'transfer' } } : p;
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

  /* ---------- экран Kaspi сразу после оплаты ---------- */
  /**
   * Его прочитала сама команда (iOS 27): строки вокруг слов «платеж принят», а из экрана перед ним заголовок, суммы, получатель и кнопка «Оплатить».
   * На экране успеха бывает только сумма без комиссии или вообще никакой, тогда верна та, что стояла на кнопке. Правила те же, что у Android
   * (Flow.java), слова те же, что в его rules.json: совпадение сверяет catch.test.cjs.
   */
  const RULES = {
    button: '^(?:подтвердить(?: и)? )?(?:оплатить|перевести|отправить|подтвердить|пополнить|купить|заплатить)(?!\\p{L})|(?:төлеу|аудару|жіберу|растау|толтыру)$',
    total: '^(?:сумма списания|итого к списанию|к списанию|итого к оплате|всего к оплате|итого|шығару сомасы|барлығы)(?!\\p{L})',
    pay: '^(?:к оплате|төлеуге|төлем сомасы)(?!\\p{L})',
    sum: '^(?:сумма(?: перевода| платежа| покупки| к зачислению)?|аударым сомасы|сома)(?!\\p{L})',
    fee: '^(?:комиссия|комиссиясы)(?!\\p{L})',
    who: '^(?:продавец|получатель|кому|магазин|поставщик|сатушы|алушы|кімге)(?!\\p{L})[: ]*',
    own: 'между своими сч|на kaspi депозит|на депозит|kaspi gold → kaspi|өз шоттар',
    generic: '^(?:платежи|платеж|переводы|перевод|kaspi qr|клиенту kaspi|клиенту каспи|оплата|оплата .*qr.*|подтверждение.*|сообщения|главная|магазин|kaspi\\.kz|kaspi|на карту .*|детали.*|чек.*|квитанция.*|история.*|готово|закрыть|назад|төлемдер|аударымдар|kaspi клиентіне)$',
    noise: 'qr|скан|способ|kaspi gold|kaspi red|депозит|бонус|сумм|комисси|сообщени|выберите|наведите|введите|камер|оплат|итого|списани|частые|заинтерес|история|квитанц|чек|вернуться|потратить|скрыть|показать|счет|номер|баланс|телефон|карт',
  }, R = Object.fromEntries(Object.entries(RULES).map(([k, v]) => [k, re(v)]));
  const OURS = re('^(?:сохран|поделиться|поиск|мой банк|оценит|повторить|подробн|перейти|на главную|вас мо)|kaspi\\.kz');      // чего у Android нет: там место названия видно по высоте
  const SURE = [['transfer', 'ваш\\S* перевод|аударымыңыз'], ['payment', 'ваш\\S* плат[её]ж|төлеміңіз'], ['qr', 'спасибо за (?:покупку|оплату)|сч[её]т оплачен|сатып алғаныңызға рахмет']].map(([k, v]) => [k, re(v)]);
  const PERSON = /^\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]+){0,2} \p{Lu}\.$/u, SIGN = re('^(?:₸|〒|тг\\.?|т|t)$');
  const low = s => s.toLowerCase().replace(/ё/g, 'е'), sumOf = s => (amount(s) || { a: 0 }).a;
  /** Строки экрана без названия приложения: оно стоит первым, а если Kaspi уже был открыт раньше, то последним. Знак тенге, стоящий отдельно, возвращается к своему числу. */
  function rows(text) {
    const out = [];
    for (const l of String(text ?? '').split(/[\r\n]+/).map(clean).filter(Boolean)) if (SIGN.test(l) && out.length && BARE.test(out[out.length - 1])) out[out.length - 1] += ' ₸'; else out.push(l);
    if (/^(?:kaspi|каспи)/i.test(out[0] || '')) out.shift(); else if (/^(?:kaspi|каспи)\S{0,12}$/i.test(out[out.length - 1] || '')) out.pop();
    return out;
  }
  const label = s => s.length < 40 && [R.total, R.pay, R.sum, R.fee].some(r => r.test(low(s)));
  const named = s => s.length > 2 && !sumOf(s) && !/^\d{1,2}:\d{2}$/.test(s) && !R.generic.test(low(s)) && !R.noise.test(low(s)) && !OURS.test(low(s)) && !R.button.test(low(s)) && !PAID.test(s) && !generic(s);
  /** «Получатель: Айгерим К.», «Продавец» и имя строкой ниже или просто имя с инициалом. */
  function whom(l) {
    for (let i = 0; i < l.length; i++) {
      const m = low(l[i]).match(R.who); if (!m) continue;
      const rest = l[i].slice(m[0].length).trim(), w = rest || l[i + 1] || '';
      if (w && (!rest || m[0].includes(':')) && !sumOf(w) && !label(w) && !R.generic.test(low(w)) && !OURS.test(low(w))) return w.slice(0, 60).trim();
    }
    return l.find(s => PERSON.test(s)) || '';
  }
  /** Что обещал экран с кнопкой: сколько спишется, сколько из этого комиссия, кому. */
  function promise(text) {
    const l = rows(text), p = { a: 0, sum: 0, fee: 0, move: false, own: R.own.test(low(l.join(' '))) }; let best = 0;
    const take = (a, n) => { if (a && n > best) { p.a = a; best = n; } };
    for (let i = 0; i < l.length; i++) {
      const s = low(l[i]), next = l[i + 1] || '';
      let a = sumOf(l[i]); if (!a && (label(s) || R.button.test(s)) && next.length < 24) a = sumOf(next);
      if (R.button.test(s)) { take(a, 90); p.move ||= /перевести|аудару/.test(s); }
      if (R.total.test(s)) take(a, 100); else if (R.pay.test(s)) take(a, 80); else if (R.sum.test(s)) { p.sum ||= a; take(a, 60); } else if (R.fee.test(s)) p.fee ||= a;
    }
    if (!p.a) p.a = l.slice(0, 4).filter(x => /^[\d\s.,]+(?:₸|тг|т)?$/i.test(x)).map(sumOf).find(Boolean) || 0;      // «Оплатить» без суммы, а сумма крупно вверху
    if (p.fee >= p.a) p.fee = 0;
    p.w = whom(l) || l.slice(0, 3).find(named) || '';
    return p;
  }
  /** Дата на экране не сегодняшняя или время не нынешнее: человек смотрит старую оплату. */
  function past(all, now) {
    const l = [...all.matchAll(new RegExp(WHEN.source, 'g'))], d = new Date(now);
    return l.length > 0 && !l.some(m => {
      const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
      return d.getFullYear() === y && d.getMonth() === m[2] - 1 && d.getDate() === +m[1] && (!m[4] || Math.abs(d.getHours() * 60 + d.getMinutes() - m[4] * 60 - m[5]) <= 5);
    });
  }
  /** Ответ тот же, что у receipt, и ещё fresh: сумму видели на кнопке перед самой оплатой, значит, это не прежний экран, к которому вернулись. */
  function screen(text, before = '', now = Date.now()) {
    const l = rows(text).join('\n').replace(/(спасибо)\n(за )/i, '$1 $2').split('\n').filter(Boolean), all = low(l.join('\n')), p = promise(before);
    const kind = (SURE.find(([, r]) => r.test(all)) || [])[0], sure = kind && SURE.find(([k]) => k === kind)[1];
    const at = l.findIndex(s => sure ? sure.test(low(s)) : PAID.test(s) || /(?:^|\s)(?:успешно (?:оплачен|пополнен)|заявка.*принята|заказ.*(?:оплачен|принят|оформлен))/i.test(low(s)));
    if (at < 0) return { no: 'на экране нет слов об оплате' };
    if (p.own) return { no: 'перевод между своими счетами' };
    if (!sure && FAILED.test(all)) return { no: 'оплата не прошла' };
    const near = [l[at], l[at + 1], l[at + 2], l[at + 3], l[at - 1], l[at - 2]].map(s => s ? sumOf(s) : 0).find(Boolean) || 0, ours = near === p.a || near === p.sum;
    if (!sure && (!p.a || near && !ours)) return { no: 'не похоже на оплату' };
    if ((!p.a || near && !ours) && past(all, now)) return { no: 'это прежняя оплата' };
    let a = near || p.a; if (p.a && a !== p.a && (p.sum === a || p.fee === p.a - a)) a = p.a;
    const up = [at - 1, at - 2, at - 3].map(i => l[i] || '').find(named) || '', w = whom(l) || (a === p.a && p.w) || up || [l[at + 1], l[at + 2]].find((s, i) => s && named(s) && sumOf(l[at + i] || '')) || '';
    const id = (all.match(/qr ?\d{6,}/) || [])[0] || (fields(l).filter(x => x[0] === 'no').map(x => x[1].match(/[A-ZА-Я]{0,4}[\d-]{5,}/i)).find(Boolean) || [])[0] || '';
    const k = /^qr/i.test(id) ? 'qr' : kind || (/перевод|аударым/.test(low(l[at])) || p.move ? 'transfer' : /покупк|заказ/.test(low(l[at])) ? 'qr' : 'payment');
    return { a, w: tidy(w), k, src: 'screen', f: '', t: now, id: id.replace(/[^\p{L}\d]/gu, '').toUpperCase(), fresh: p.a > 0 && a === p.a };
  }

  /** Тот же ключ места, что в core.js: по нему запоминается, на что это обычно. */
  const who = w => (w || '').toLowerCase().replace(/[^\p{L}\s]+/gu, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');

  /**
   * Что прислала команда: текст уведомления, а с Apple Pay до iOS 27 — ещё место и сумма. Чек из «Поделиться» начинается со слова «#чек»,
   * экран Kaspi после оплаты — со слова «#экран», номера, под которым за Kaspi следила эта команда, и счёта её взглядов; ниже «#до» — экран с кнопкой.
   * ours — пишет команда «Записать трату» (iOS 27). Её узнают по меткам, у прежней «Мои расходы» их нет: «#увед» — уведомление, «#экран» с третьим числом, её версией,
   * «#привет N да сам 0 1 3 24» — её подключили, и она уже открыла Kaspi: читается ли его экран (да, нет, мимо — Kaspi не увидела), запустило ли это её саму (сам, ждёт)
   * и сколько строк со словами было при каждом взгляде: у экрана с кодом их мало,
   * «#каспи да 0» или «#каспи нет 0» — то же самое, когда команду впервые запустило само открытие Kaspi, а ответить при подключении она не успела.
   */
  function unpack(m) {
    const s = x => String(x ?? ''), text = s(m.text), pay = s(m.merchant) || s(m.amount), paper = text.match(/^#чек\s*/), seen = text.match(/^#экран ?(\d*) ?(\d*) ?(\d*)\s*/);
    const [, word, more, eye, auto, rows] = text.match(/^#(привет|каспи|увед) ?(\S*)(?: (да|нет|мимо) (сам|ждёт))?([ \d]*)\n?/) || [], looks = (rows || '').trim().replace(/^0( |$)/, ''), own = { app: 'команда', title: '', sub: '', body: '', ours: true };
    if (word === 'привет') return { ...own, hello: +more || 1, sight: { да: 'yes', нет: 'no' }[eye] || '', auto: auto === 'сам', rows: looks };
    if (word === 'каспи') return { ...own, sight: more === 'да' ? 'yes' : 'no', rows: looks };
    if (word === 'увед') return { ...own, app: '', body: text.slice(text.indexOf('\n') + 1) };
    if (paper) return { app: 'чек', title: '', sub: '', body: text.slice(paper[0].length), paper: true };
    if (seen) { const [body, before = ''] = text.slice(seen[0].length).split(/\n#до(?:\n|$)/); return { app: 'экран', title: '', sub: '', body: body.trim(), before: before.trim() === '-' ? '' : before.trim(), run: seen[1], looks: +seen[2], screen: true, ours: !!seen[3] }; }
    return { app: pay ? 'Wallet' : '', title: s(m.merchant), sub: '', body: [text, s(m.amount)].filter(Boolean).join('\n') };
  }

  return { RULES, WORDS, parse, receipt, screen, mask, who, unpack, clean, amount };
})();
