// Offline support: serve the app from the cache, refresh the cache in the background.
// The evening owl: when the push Worker wakes the app, show today's owl from the owl box; a tap opens the app.
// Bump VERSION when files change so old caches are cleared, together with js/version.js (shown in Settings).
importScripts('js/owlbox.js');

const VERSION = 'expensiarmus-web-1.27.1';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'fonts/cinzel.ttf',
  'js/app.js', 'js/model.js', 'js/money.js', 'js/summary.js', 'js/queries.js', 'js/csv.js', 'js/store.js', 'js/reminder.js', 'js/goals.js', 'js/words.js', 'js/settings.js', 'js/trips.js', 'js/widget.js', 'js/owlbox.js', 'js/push.js', 'js/push-config.js', 'js/version.js',
  'icons/favicon-64.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'icons/emblems/cat_rent.png', 'icons/emblems/cat_supermarket.png', 'icons/emblems/cat_entertainment.png', 'icons/emblems/cat_bills.png', 'icons/emblems/cat_shopping.png', 'icons/emblems/cat_fuel.png', 'icons/emblems/cat_other.png', 'icons/emblems/food_delivery.png', 'icons/emblems/food_dine_out.png', 'icons/emblems/food_day_to_day.png', 'icons/emblems/tab_ledger.png', 'icons/emblems/tab_calendar.png', 'icons/emblems/tab_annals.png', 'icons/emblems/tab_goals.png', 'icons/emblems/tab_settings.png',
  'icons/emblems/logo_pouch.png', 'icons/emblems/search_light.png', 'icons/emblems/search_dark.png', 'icons/emblems/today_light.png', 'icons/emblems/today_dark.png', 'icons/emblems/star_on_light.png', 'icons/emblems/star_off_light.png', 'icons/emblems/star_on_dark.png', 'icons/emblems/star_off_dark.png', 'icons/emblems/check_light.png', 'icons/emblems/check_dark.png', 'icons/emblems/quill_light.png', 'icons/emblems/quill_dark.png', 'icons/emblems/trip.png', 'icons/emblems/set_geminio.png', 'icons/emblems/set_apparate.png', 'icons/emblems/set_reminder.png', 'icons/emblems/set_theme_system.png', 'icons/emblems/set_theme_light.png', 'icons/emblems/set_theme_dark.png',
];

self.addEventListener('install', (event) => {
  // Bypass the browser's HTTP cache so a new version never mixes with stale files of the old one.
  event.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(event.request, { ignoreSearch: true });
      const fresh = fetch(event.request, { cache: 'no-cache' })
        .then((res) => {
          if (res.ok) cache.put(event.request, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || fresh;
    }),
  );
});

// A push carries no message: the owl's words come from the owl box the page keeps up to date (today's count and
// total, and on the 1st last month's recap). iOS insists that every push shows a notification, so one always does.
self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let box = null;
    try {
      box = await self.owlBox.get('owls');
    } catch {
      // no owl box yet: the fallback owl below
    }
    const owls = self.owlBox.pickOwls(box, self.owlBox.localDay(new Date()));
    await Promise.all(owls.map((o) => self.registration.showNotification(o.title, {
      body: o.body, tag: o.tag, icon: 'icons/icon-192.png', data: { route: o.route },
    })));
  })());
});

// A tap opens the app (the Ledger). The note covers iOS opening the start page instead of the asked-for screen.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const route = event.notification.data?.route || '#/';
  event.waitUntil((async () => {
    try {
      await self.owlBox.set('open', { route, at: Date.now() });
    } catch {
      // without the note the message below still does it
    }
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (windows.length) {
      await windows[0].focus();
      windows[0].postMessage({ type: 'owl-open', route });
      return;
    }
    await self.clients.openWindow(new URL(`index.html${route}`, self.registration.scope).href);
  })());
});
