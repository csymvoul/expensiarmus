// The owl box: a tiny store in IndexedDB shared by the page and its service worker (which can't read the
// page's localStorage). The page keeps the coming evenings' owls in it; when a push arrives the service worker
// picks today's and shows them. When one is tapped, the service worker leaves an "open" note for the page.
// A plain script (not a module), so the service worker can load it with importScripts too.
(function (root) {
  const DB = 'expensiarmus-owl';
  const STORE = 'kv';
  const FALLBACK = { title: "Did you record today's expenses?", body: 'Tap to open the ledger.' };

  function run(mode, work) {
    return new Promise((resolve, reject) => {
      const open = root.indexedDB.open(DB, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction(STORE, mode);
        const req = work(tx.objectStore(STORE));
        tx.oncomplete = () => { db.close(); resolve(req ? req.result : undefined); };
        tx.onerror = () => { db.close(); reject(tx.error); };
      };
    });
  }

  const pad = (n) => String(n).padStart(2, '0');

  root.owlBox = {
    get: (key) => run('readonly', (s) => s.get(key)),
    set: (key, value) => run('readwrite', (s) => s.put(value, key)),
    del: (key) => run('readwrite', (s) => s.delete(key)),

    /** "2026-12-16" for [d] on the phone's own clock. */
    localDay: (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,

    /**
     * The notifications for [day] from the saved box ({ owls: [...], fallback }): that evening's owl (and on the 1st
     * the month's recap). A push must always show something, so with nothing saved for the day the fallback owl.
     * A tap opens the app (the Ledger).
     */
    pickOwls(box, day) {
      const owls = (box && Array.isArray(box.owls) ? box.owls : []).filter((o) => o && o.date === day && o.title);
      if (owls.length) return owls.map((o) => ({ title: o.title, body: o.body || '', route: o.route || '#/', tag: o.id || `owl-${day}` }));
      const f = (box && box.fallback) || FALLBACK;
      return [{ title: f.title || FALLBACK.title, body: f.body || FALLBACK.body, route: '#/', tag: `owl-${day}` }];
    },

    /** A tap's note is acted on only while fresh, so an old note never jumps the app somewhere later. */
    isFresh: (note, now, minutes = 10) => !!note && typeof note.route === 'string' && now - note.at < minutes * 60000,
  };
})(typeof self !== 'undefined' ? self : globalThis);
