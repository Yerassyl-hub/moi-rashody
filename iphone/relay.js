'use strict';
/**
 * Дорога от «Команд» до приложения. Веб-приложение не умеет принимать данные от «Команд» напрямую, поэтому команда отправляет текст
 * уведомления на открытый сервис ntfy.sh, а тот шлёт его сюда push-сообщением. Адрес случайный и известен только этому айфону.
 * Если пересылка переедет на другой сервер ntfy, меняется одна строка HOST (и разрешение в index.html).
 */
self.Relay = (() => {
  const HOST = 'https://ntfy.sh';
  const topic = () => 'mr' + [...crypto.getRandomValues(new Uint8Array(24))].map(x => 'abcdefghijklmnopqrstuvwxyz234567'[x & 31]).join('');   // 120 бит
  const address = t => `${HOST}/${t}`;                                       // его человек вставляет в команду
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  async function ask(path, opt) {
    const r = await fetch(HOST + path, { cache: 'no-store', signal: AbortSignal.timeout(12000), ...opt });
    if (!r.ok) throw new Error('ntfy ответил ' + r.status);
    return r;
  }

  /** Подписка живёт 60 дней, поэтому продлевается при каждом входе. */
  async function connect(reg, t) {
    const key = bytes((await (await ask('/v1/config')).json()).web_push_public_key);
    let sub = await reg.pushManager.getSubscription();
    const old = sub && sub.options && sub.options.applicationServerKey;
    if (old && String(new Uint8Array(old)) !== String(key)) { await sub.unsubscribe(); sub = null; }
    sub = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    const { endpoint, keys } = sub.toJSON();
    await ask('/v1/webpush', { method: 'POST', body: JSON.stringify({ endpoint, auth: keys.auth, p256dh: keys.p256dh, topics: [t] }) });
  }
  /** Что пришло за 12 часов: дольше сервис не хранит. Нужно, если push потерялся. */
  async function missed(t) {
    const text = await (await ask(`/${t}/json?poll=1&since=12h`)).text();
    return text.split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(m => m.event === 'message');
  }
  /** Проверка всей дороги, кроме самой команды. */
  const probe = t => ask('/' + t, { method: 'POST', body: 'probe', headers: { 'Content-Type': 'text/plain' } });

  return { topic, address, connect, missed, probe, HOST };
})();
