// The evening owl as a push notification for the web app (iPhone home-screen app, or a browser that allows it).
// The phone registers its push address with the Worker (push/), which wakes it at the reminder time.

/**
 * Can this copy of the app get pushes? 'native' (the iPhone app has its own owls), 'ready', 'install'
 * (an iPhone Safari tab: only the home-screen app may), or 'unsupported'.
 */
export function pushSupport({ native, standalone, ios, hasPush, configured }) {
  if (native) return 'native';
  if (!configured || !hasPush) return ios && !standalone && configured ? 'install' : 'unsupported';
  if (ios && !standalone) return 'install';
  return 'ready';
}

/** The browser's own view of where it runs. */
export function environment(win = globalThis) {
  const nav = win.navigator ?? {};
  return {
    standalone: !!(win.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true),
    ios: /iPhone|iPad|iPod/.test(nav.userAgent ?? ''),
    hasPush: 'PushManager' in win && 'Notification' in win && !!nav.serviceWorker,
  };
}

/** The base64url public key as the bytes PushManager.subscribe wants. */
export function keyBytes(b64url) {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64url.length % 4)) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** What the Worker is told: the push address, the reminder time, the phone's time zone and this copy's name. */
export function registration(endpoint, time, tz, device) {
  return device ? { endpoint, time, tz, device } : { endpoint, time, tz };
}

export const DEVICE_KEY = 'expensiarmus.device';

/**
 * This copy of the app's own random name, made once and kept with its data. With it the Worker keeps one entry per
 * device, so when iOS hands the app a new push address the old one is replaced instead of sending a second owl.
 */
export function deviceId(storage, make = () => crypto.randomUUID()) {
  let id = null;
  try { id = storage.getItem(DEVICE_KEY); } catch { /* no storage: a new name each time is still safe */ }
  if (!/^[A-Za-z0-9-]{8,64}$/.test(id ?? '')) {
    id = make();
    try { storage.setItem(DEVICE_KEY, id); } catch { /* see above */ }
  }
  return id;
}

async function call(worker, path, body, fetcher) {
  const res = await fetcher(`${worker}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) {
    let msg = `The owl's server answered ${res.status}.`;
    try { msg = (await res.json()).error ?? msg; } catch { /* keep the status */ }
    throw new Error(msg);
  }
}

/** The service worker's registration, or an error after [ms] if it never starts (instead of waiting forever). */
export function readyWithin(sw, ms = 10000) {
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("the app's background script isn't running. Close Expensiarmus and open it again")), ms);
  });
  return Promise.race([sw.ready, late]).finally(() => clearTimeout(timer));
}

/** The current push subscription, or null. */
export async function currentSubscription(sw = navigator.serviceWorker, ms = 10000) {
  const reg = await readyWithin(sw, ms);
  return reg.pushManager.getSubscription();
}

/**
 * Turns the pushes on: subscribes (iOS asks for permission first; the caller has already asked) and registers
 * the address, time and time zone with the Worker.
 */
export async function turnOn({ worker, publicKey, device }, time, tz, sw = navigator.serviceWorker, fetcher = fetch) {
  const reg = await readyWithin(sw);
  const sub = (await reg.pushManager.getSubscription())
    ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  await call(worker, '/subscribe', registration(sub.endpoint, time, tz, device), fetcher);
  return sub;
}

/**
 * Tells the Worker the current address, time and time zone, when the pushes are on: after a new time, and each
 * time the app opens (so a new address from iOS replaces the old one; the Worker only writes when it changed).
 */
export async function updateTime({ worker, device }, time, tz, sw = navigator.serviceWorker, fetcher = fetch) {
  const sub = await currentSubscription(sw);
  if (sub) await call(worker, '/subscribe', registration(sub.endpoint, time, tz, device), fetcher);
  return !!sub;
}

/** Turns the pushes off: the Worker forgets the address and the browser drops the subscription. */
export async function turnOff({ worker, device }, sw = navigator.serviceWorker, fetcher = fetch) {
  const sub = await currentSubscription(sw);
  if (!sub) return;
  try {
    await call(worker, '/unsubscribe', device ? { endpoint: sub.endpoint, device } : { endpoint: sub.endpoint }, fetcher);
  } finally {
    await sub.unsubscribe();
  }
}
