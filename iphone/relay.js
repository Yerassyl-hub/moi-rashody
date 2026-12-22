'use strict';
/**
 * Дорога от «Команд» до приложения. Веб-приложение не умеет принимать данные от «Команд» напрямую, поэтому команда отправляет текст уведомления
 * нашему приёмнику (iphone/relay/rashody.js), а тот сразу шлёт его сюда зашифрованным push-сообщением и ничего не хранит.
 * Переедет приёмник — меняется строка HOST и разрешение в app.html.
 */
self.Relay = (() => {
  const HOST = 'https://clipper.jaqynda-kz.com/api/rashody';
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  async function ask(url, body) {
    const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(15000), ...body && { method: 'POST', body: JSON.stringify(body) } });
    const j = await r.json();
    if (!r.ok) throw new Error(`приёмник ответил ${r.status} ${j.error || j.say || ''}`);
    return j;
  }
  /** Подписывает этот айфон и возвращает его секретный адрес: человек вставляет его в команду. Пока подписка та же, адрес тоже тот же. */
  async function connect(reg) {
    const key = bytes((await ask(HOST)).key);
    let sub = await reg.pushManager.getSubscription();
    const old = sub && sub.options && sub.options.applicationServerKey;
    if (old && String(new Uint8Array(old)) !== String(key)) { await sub.unsubscribe(); sub = null; }
    sub = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    const { endpoint, keys } = sub.toJSON();
    return (await ask(HOST, { endpoint, ...keys })).address;
  }
  /** Проверка всей дороги, кроме самой команды. */
  const probe = address => ask(address, { probe: 1 });

  return { connect, probe, HOST };
})();
