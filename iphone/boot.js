'use strict';
/* Запуск на айфоне: сначала данные из базы, потом общие страницы, которые ждут их готовыми. */
(async () => {
  // Уведомления и своё хранилище есть только у приложения с экрана «Домой», поэтому в браузере показывается, как его поставить.
  if (navigator.standalone !== true && !matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches) { location.replace('../'); return; }
  const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('нет ' + src)); document.head.append(s); });
  await Phone.start();
  await add('core.js');
  await add('app.js');
})();
