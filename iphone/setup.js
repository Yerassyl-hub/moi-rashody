'use strict';
/**
 * Чем страницы на айфоне отличаются от Android: ссылки в Kaspi, свои цифры для суммы, включение автоучёта.
 * core.js и app.js берут это через window.IPHONE.
 */
window.IPHONE = (() => {
  // Те же адреса, что в assets/web/rules.json: совпадение сверяет iphone/check.cjs.
  const links = { qr: 'https://kaspi.kz/qr', transfer: 'https://l.kaspi.kz/nra4iI0BrUs', payment: 'https://l.kaspi.kz/U9spQ17eDjm' };
  const NAME = 'Мои расходы', q = encodeURIComponent;
  const RUN = `shortcuts://run-shortcut?name=${q(NAME)}&input=text&text=${q('проверка')}`, OPEN = `shortcuts://open-shortcut?name=${q(NAME)}`;
  /** Файл команды «Команды» принимают только из загрузок Safari, поэтому её добавляют со страницы, которую открывает сам Safari. */
  const ADD = 'x-safari-' + new URL('../command.html', document.baseURI).href;
  /**
   * iOS 27 отдаёт «Командам» уведомления любых приложений и текст с экрана, до неё они видели только оплату через Wallet.
   * Номер версии приложению с экрана «Домой» не виден, узнаём по новинке, а человек может поправить.
   */
  const is27 = () => (Phone.kv.ios || ('ariaNotify' in Element.prototype ? 27 : 17)) === 27;
  let went = false;

  /* ---------- включение автоучёта ---------- */
  const PARTS = [['Уведомления', 'Включены'], ['Команда', 'Добавлена'], ['Автоматизация', 'Включена']];
  const when = t => `${dayName(key(new Date(t)), false).toLowerCase()} в ${clock(t)}`;
  const steps = l => `<ol class="steps">${l.map(x => `<li><span>${x}</span></li>`).join('')}</ol>`;
  const STEP = [
    () => Phone.may() === 'denied' ? `
      <p class="note">Уведомления для «${NAME}» выключены. Включите их: Настройки → Уведомления → ${NAME}, и вернитесь сюда.</p>
      <div class="acts col"><button class="btn" data-on>Проверить ещё раз</button><button class="lnk" data-no>Буду записывать сам</button></div>` : `
      ${is27() ? `<p class="note">Платите как обычно, а трату запишет встроенное приложение «Команды». Об <b>Apple Pay</b> и <b>Kaspi Алақан</b> оно узнаёт из уведомлений, а <b>QR, переводы и платежи</b> замечает в самом Kaspi по экрану «Платёж принят».</p>`
        : `<p class="note">После оплаты через <b>Apple Pay</b> айфон показывает уведомление. Встроенное приложение «Команды» передаст его сюда, и трата запишется сама, даже когда приложение закрыто.</p>`}
      <p class="note">Команда отправляет только сумму и слова рядом с ней. Коды подтверждения, номера карт и ИИН остаются на айфоне. Текст идёт через сервер приложения <span class="nb">clipper.jaqynda-kz.com</span>, он сразу передаёт его сюда и ничего не хранит.</p>
      <div class="acts col"><button class="btn" data-on>Включить уведомления</button><button class="lnk" data-no>Буду записывать сам</button></div>`,
    () => `
      ${Phone.kv.moved ? '<p class="note">Айфон отменил прежний адрес для уведомлений, и команда шлёт оплаты по старому. Замените его на новый.</p>' : ''}
      ${steps(Phone.kv.moved ? ['Нажмите «Открыть команду». Новый адрес скопируется сам', `В первом блоке «Текст» сотрите старый адрес и вставьте новый${is27() ? '' : ', потом нажмите «Готово»'}`, 'Вернитесь сюда и нажмите «Запустить команду»']
      : ['Нажмите «Добавить команду». Адрес скопируется сам, а в Safari откроются шаги', 'Пройдите их и вернитесь сюда', `Нажмите «Запустить команду». Айфон спросит, можно ли ей отправлять текст: ${is27() ? '«Разрешить», потом «Разрешать всегда»' : '«Разрешать всегда»'}`])}
      <div class="acts col">${Phone.kv.added ? `<a class="btn" href="${RUN}">Запустить команду</a>${Phone.kv.moved ? `<a class="lnk" href="${OPEN}" data-add>Открыть команду ещё раз</a>` : `<a class="lnk" href="${ADD}" data-add>Открыть шаги ещё раз</a>`}`
      : Phone.kv.moved ? `<a class="btn" href="${OPEN}" data-add>Открыть команду</a><button class="lnk" data-lost>Команды больше нет</button>`
      : `<a class="btn" href="${ADD}" data-add>Добавить команду</a><button class="lnk" data-added>Уже добавил</button>`}</div>
      ${Phone.kv.added ? '<p class="note waits" role="status">Жду ответ от команды</p><p class="note end">Айфон не нашёл команду? Она сохранилась под другим именем. Откройте её в «Командах», нажмите на имя вверху, выберите «Переименовать» и впишите «Мои расходы».</p>' : Phone.kv.moved ? '' : `<p class="note end">${is27() ? 'Это шаги для iOS 27. <button class="lk" data-ios="17">У меня старее</button>' : 'Это шаги для iOS 17–26: сама запишется оплата через Apple Pay, остальное по квитанции Kaspi. <button class="lk" data-ios="27">У меня iOS 27</button>'}</p>`}`,
    () => is27() ? `
      <p class="note">Команда должна начинаться с двух блоков:</p>
      <p class="trig">${icon('bell-ringing')}<span>Когда я получаю уведомление от приложения <b>Kaspi.kz</b> <b>Wallet</b></span></p>
      <p class="trig">${icon('device-mobile')}<span>Когда приложение <b>Kaspi.kz</b> <b>Открывается</b></span></p>
      <p class="note">Если их ещё нет:</p>
      ${steps(['Откройте команду, внизу нажмите «Поиск», потом «Автоматизация»', 'Пролистайте список и выберите «Уведомление». В новом блоке нажмите «Приложение» и выберите <b>Kaspi.kz</b>, потом плюс и <b>Wallet</b>', 'Так же найдите «Приложение», нажмите на это слово в новом блоке и выберите <b>Kaspi.kz</b>'])}
      <div class="acts col"><button class="btn" data-armed>Оба блока есть</button><a class="lnk" href="${OPEN}">Открыть команду</a></div>` : `
      ${steps(['В «Командах» откройте «Автоматизация», нажмите + и выберите «Wallet» или «Транзакция»', 'Отметьте карты, которыми платите', 'Выберите «Немедленный запуск», потом «Далее»', `Выберите команду «${NAME}»`])}
      <p class="note">Kaspi Алақан до iOS 27 сам не запишется. Обновите айфон, и он тоже попадёт в автоучёт.</p>
      <div class="acts col">${went ? '<button class="btn" data-armed>Готово, включил</button><a class="lnk" href="shortcuts://" data-went>Открыть ещё раз</a>' : '<a class="btn" href="shortcuts://" data-went>Открыть «Команды»</a><button class="lnk" data-armed>Уже включил</button>'}</div>`,
    () => `
      <p class="note">${Phone.kv.real ? `Последняя оплата пришла ${when(Phone.kv.real)}.` : `Жду первую оплату. Она запишется сама, а приложение спросит, на что ушли деньги.${is27() ? ' Если айфон спросит, можно ли команде отправить текст, нажмите «Разрешать всегда».' : ''}`}</p>
      <p class="note">${is27() ? 'Если оплата по QR, перевод или платёж в Kaspi не записались, значит, он закрыл свой экран от чтения. Тогда откройте' : 'О QR, переводах и платежах Kaspi не присылает уведомлений. Откройте'} в Kaspi квитанцию, нажмите «Поделиться» и выберите «${NAME}»: сумма и получатель запишутся сами.</p>
      <p class="note">Можно и без неё: платите кнопками снизу, и после возврата приложение спросит сумму.</p>
      <details class="note"><summary>Apple Pay${is27() ? ' или Алақан' : ''} не записался?</summary>Проверьте, что айфон показал уведомление${is27() ? ' от Kaspi.kz или Wallet' : ''}, а в «Командах» на вкладке «Автоматизация» переключатель «${NAME}» включён. Иногда iOS сама пропускает уведомление, тогда добавьте трату через плюс.</details>
      <div class="acts"><button class="lnk" data-again>Шаги ещё раз</button><i class="sp"></i><button class="btn" data-x>Понятно</button></div>`,
  ];

  let box = null, shown = -1;
  function setup() {
    if (box) return;
    const s = box = sheet('', { label: 'Автоучёт', onClose: () => { box = null; drawAll(); } });
    let look = null;                                                        // шаг, который человек открыл сам
    s.draw = () => {
      const at = look ?? Phone.stage(), done = Phone.stage(); shown = done;
      if (done === 3 && !D.set.had) setting('had', 1);
      s.innerHTML = `<div class="sh"><h1 class="st">${done === 3 && look === null ? 'Автоучёт работает' : 'Автоучёт'}</h1><i class="sp"></i>${X}</div>
        <div class="parts">${PARTS.map(([n, ok], i) => `<${done > i ? `button data-look="${i}"` : 'div'} class="row${i === at ? ' q' : ''}"><span class="lead"><span class="t">${n}</span><span class="n">${done > i || (i === 2 && Phone.kv.moved) ? ok : i === at ? 'Сейчас' : 'Потом'}</span></span></${done > i ? 'button' : 'div'}>`).join('')}</div>
        ${STEP[at]()}<p class="err" role="alert"></p>`;
    };
    s.draw();
    s.tick = () => { if (Phone.stage() !== shown) { look = null; s.draw(); } };
    const fail = text => { $('.err', s).textContent = text; };
    s.addEventListener('click', async e => {
      const b = e.target.closest('button,a'); if (!b) return;
      const d = b.dataset;
      if ('on' in d) {
        b.disabled = true; b.textContent = 'Включаю…'; setting('manual', 0);
        try { const ok = await Phone.allow(); look = null; s.draw(); if (!ok) fail('Айфон не разрешил уведомления.'); }
        catch (x) { A.oops(x && x.stack || x); s.draw(); fail(navigator.onLine ? 'Сервер приложения не ответил. Попробуйте ещё раз через минуту.' : 'Нет интернета. Подключитесь и попробуйте ещё раз.'); }
      }
      else if ('add' in d) { A.copy(Phone.kv.address); toast('Адрес скопирован'); setTimeout(() => { Phone.set('added', Date.now()); if (box) s.draw(); }, 900); }
      else if ('added' in d) { Phone.set('added', Date.now()); s.draw(); }
      else if ('lost' in d) { for (const k of ['moved', 'real', 'armed']) Phone.set(k, null); s.draw(); }
      else if ('went' in d) setTimeout(() => { went = true; if (box) s.draw(); }, 900);
      else if ('no' in d) { setting('manual', 1); s.finish(); }
      else if (d.ios) { Phone.set('ios', +d.ios); Phone.set('added', null); s.draw(); }
      else if ('armed' in d) { await Phone.set('armed', Date.now()); look = null; load(); s.draw(); }
      else if ('again' in d) { look = 1; s.draw(); }
      else if (d.look) { look = +d.look === Phone.stage() ? null : +d.look; s.draw(); }
    });
  }
  /** Пришло сообщение или человек вернулся: если шаг пройден, лист сам переходит к следующему. */
  const tick = () => { if (box) box.tick(); };

  /* ---------- сумма ---------- */
  /**
   * Системную клавиатуру iOS открывает только в ответ на касание, а сумму приложение спрашивает само, поэтому цифры свои.
   * Пока сумма вводится, на листе только она; «Дальше» открывает категории.
   */
  function pad(i, box, cents, put) {
    const s = box.closest('dialog'), acts = $('.acts', s), p = document.createElement('div');
    i.readOnly = true; i.inputMode = 'none'; i.autofocus = false;
    p.className = 'pad';
    p.innerHTML = [...'123456789', cents ? ',' : '', '0', '<'].map(k => k ? `<button type="button" data-k="${k}"${k === '<' ? ' aria-label="Стереть"' : k === ',' ? ' aria-label="Запятая"' : ''}>${k === '<' ? icon('backspace') : k}</button>` : '<i></i>').join('');
    box.after(p);
    let down = 0, hold = 0;
    const press = k => { const v = i.value.replace(/\s/g, ''); put(k === '<' ? v.slice(0, -1) : k === ',' ? (v.includes(',') ? v : (v || '0') + ',') : v + k); };
    p.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      down = e.timeStamp; press(b.dataset.k); clearTimeout(hold);
      if (b.dataset.k === '<') hold = setTimeout(put, 500, '');
    });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) p.addEventListener(n, () => clearTimeout(hold));
    p.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-k]'); if (b && e.timeStamp - down > 1500) press(b.dataset.k); });   // VoiceOver и клавиатура
    if (!$('.tiles', s)) { p.classList.add('on'); return; }
    const next = document.createElement('button'); next.className = 'btn'; next.dataset.next = ''; next.textContent = 'Дальше'; acts.append(next);
    const typing = on => { s.classList.toggle('typing', on); s.scrollTop = 0; };
    next.addEventListener('click', () => { if (tiyn(i.value)) typing(false); else toast('Введите сумму'); });
    box.addEventListener('click', () => typing(true));
    typing(!i.value);
  }

  return {
    links, setup, tick, pad,
    nag: () => D.set.had && Phone.stage() < 3 ? ['Автоучёт выключился', 'Включить'] : [['Включить автоучёт оплат', ''], ['Осталось добавить команду', 'Дальше'], ['Осталась автоматизация', 'Дальше'], ['', '']][Phone.stage()],
    get empty() {
      return is27() ? 'Платите кнопками снизу: Kaspi откроется сам. Когда включён автоучёт, оплата записывается сама, а если Kaspi закрыл экран от чтения, поделитесь квитанцией с «Мои расходы». Наличные добавляйте через плюс.'
        : 'Платите кнопками снизу: Kaspi откроется сам. Потом поделитесь квитанцией с «Мои расходы» или введите сумму, когда вернётесь. Apple Pay записывается сам, когда включён автоучёт. Наличные добавляйте через плюс.';
    },
    lines: () => `<button class="line two" data-open="screen">${icon('bell-ringing')}<span class="t">Автоучёт<small>${is27() ? 'Kaspi, Алақан и Apple Pay' : 'Apple Pay и квитанции Kaspi'}</small></span><span class="state${Phone.stage() === 3 ? '">Включён' : ' no">Включить'}</span></button>`,
    note: 'Траты хранятся только на этом айфоне. Если удалить приложение с экрана «Домой», они удалятся вместе с ним.',
  };
})();
