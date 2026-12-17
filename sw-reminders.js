/* Local daily-reminder helper, imported by the generated service worker (same origin, no network).
   The page keeps a small JSON record in Cache Storage ("ces-reminder-v1"); on a `periodicsync` tick
   (installed Chrome on Android, best effort) we show a LOCAL notification if the reminder time has passed
   and today's affirmation is not done. No push server, no tracking, no text from the book. */
const REMINDER_CACHE = 'ces-reminder-v1';
const REMINDER_KEY = '/_ces/reminder.json';
// The app's base path ("/" or "/<repo>/" on GitHub Pages): the service worker's scope.
const SCOPE = new URL(self.registration.scope).pathname;
const REMINDER_TAG = 'ces-daily-affirmation';

const localDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function readState() {
  try {
    const c = await caches.open(REMINDER_CACHE);
    const r = await c.match(REMINDER_KEY);
    return r ? await r.json() : null;
  } catch { return null; }
}
async function writeState(s) {
  const c = await caches.open(REMINDER_CACHE);
  await c.put(REMINDER_KEY, new Response(JSON.stringify(s), { headers: { 'content-type': 'application/json' } }));
}

async function checkReminder() {
  const s = await readState();
  if (!s || !s.enabled) return;
  const now = new Date();
  const day = localDay(now);
  const [h, m] = String(s.time || '09:00').split(':').map(Number);
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return;
  if (s.doneDay === day || s.notifiedDay === day) return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  await self.registration.showNotification(s.title || 'Corps & Sens', {
    body: s.body || '', tag: 'ces-daily', icon: SCOPE + 'icons/icon-192.png', badge: SCOPE + 'icons/icon-192.png', lang: s.lang || 'fr',
  });
  await writeState({ ...s, notifiedDay: day });
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === REMINDER_TAG) event.waitUntil(checkReminder());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = all[0];
    if (open) { await open.focus(); return; }
    await self.clients.openWindow(SCOPE + '#/search');
  })());
});
