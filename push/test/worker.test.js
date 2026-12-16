import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSubscription, isDue, isPushEndpoint, localNow, upsert, remove, MAX_SUBSCRIPTIONS, allowedOrigins } from '../src/rules.js';
import { vapidToken, pushRequest, publicKeyOf } from '../src/vapid.js';
import { handleRequest, sendDue } from '../src/index.js';

const APPLE = 'https://web.push.apple.com/QGuQyavXutnMHT1ldLNyO5fjtyvVf7o6kH0yCDd1w8Pdw1Ojz';
const sub = (over = {}) => ({ endpoint: APPLE, time: '21:30', tz: 'Europe/Athens', ...over });

// --- rules ---

test('only https addresses of known push services are accepted', () => {
  assert.ok(isPushEndpoint(APPLE));
  assert.ok(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc'));
  assert.ok(isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x'));
  assert.ok(!isPushEndpoint('http://web.push.apple.com/x'));
  assert.ok(!isPushEndpoint('https://evil.example.com/x'));
  assert.ok(!isPushEndpoint('https://web.push.apple.com.evil.example/x'));
  assert.ok(!isPushEndpoint('not a url'));
  assert.ok(!isPushEndpoint(42));
});

test('a registration needs a push address, a time and a real time zone', () => {
  assert.deepEqual(checkSubscription({ ...sub(), extra: 'dropped' }).sub, sub());
  assert.match(checkSubscription(null).error, /JSON object/);
  assert.match(checkSubscription(sub({ endpoint: 'https://x.example/y' })).error, /push service/);
  assert.match(checkSubscription(sub({ time: '9:30' })).error, /21:30/);
  assert.match(checkSubscription(sub({ time: '24:00' })).error, /21:30/);
  assert.match(checkSubscription(sub({ tz: 'Mars/Olympus' })).error, /time zone/);
});

test('local time follows the time zone, summer time included', () => {
  // 19:30 UTC is 21:30 in Athens in winter (UTC+2)…
  assert.deepEqual(localNow(new Date('2026-12-16T19:30:00Z'), 'Europe/Athens'), { date: '2026-12-16', minutes: 21 * 60 + 30 });
  // …and 18:30 UTC is 21:30 in summer (UTC+3).
  assert.deepEqual(localNow(new Date('2026-07-01T18:30:00Z'), 'Europe/Athens'), { date: '2026-07-01', minutes: 21 * 60 + 30 });
  // 22:30 UTC on the 31st is already 1 January in Athens.
  assert.equal(localNow(new Date('2026-12-31T22:30:00Z'), 'Europe/Athens').date, '2027-01-01');
});

test('the owl is due from its time until an hour later, once a day', () => {
  const s = sub();
  assert.ok(!isDue(s, new Date('2026-12-16T19:25:00Z')), '21:25: not yet');
  assert.ok(isDue(s, new Date('2026-12-16T19:30:00Z')), '21:30: due');
  assert.ok(isDue(s, new Date('2026-12-16T20:25:00Z')), '22:25: a late run still sends it');
  assert.ok(!isDue(s, new Date('2026-12-16T20:30:00Z')), '22:30: too late, skip the day');
  assert.ok(!isDue({ ...s, lastSent: '2026-12-16' }, new Date('2026-12-16T19:35:00Z')), 'already sent today');
  assert.ok(isDue({ ...s, lastSent: '2026-12-15' }, new Date('2026-12-16T19:35:00Z')), 'sent yesterday: due again');
  // Summer: 21:30 Athens is 18:30 UTC.
  assert.ok(isDue(s, new Date('2026-07-01T18:30:00Z')));
  assert.ok(!isDue(s, new Date('2026-07-01T19:30:00Z')));
});

test('registrations are kept by address, and the list is capped', () => {
  const one = upsert([], sub());
  assert.equal(one.length, 1);
  const again = upsert([{ ...sub(), lastSent: '2026-12-15' }], sub({ time: '22:00' }));
  assert.deepEqual(again, [{ ...sub({ time: '22:00' }), lastSent: '2026-12-15' }]);
  const full = Array.from({ length: MAX_SUBSCRIPTIONS }, (_, i) => sub({ endpoint: `${APPLE}${i}` }));
  assert.equal(upsert(full, sub({ endpoint: `${APPLE}new` })), null);
  assert.equal(upsert(full, sub({ endpoint: `${APPLE}3`, time: '20:00' })).length, MAX_SUBSCRIPTIONS);
  assert.deepEqual(remove(one, APPLE), []);
  assert.deepEqual(allowedOrigins(' https://a.example , https://b.example,'), ['https://a.example', 'https://b.example']);
});

// --- VAPID ---

async function keys() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { pair, privateJwk: await crypto.subtle.exportKey('jwk', pair.privateKey) };
}
const unb64 = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

test('the VAPID token is a signed ES256 JWT for the push service, checkable with the public key', async () => {
  const { pair, privateJwk } = await keys();
  const now = Date.parse('2026-12-16T19:30:00Z');
  const token = await vapidToken(privateJwk, APPLE, 'https://csymvoul.github.io/expensiarmus/', now);
  const [h, c, s] = token.split('.');
  assert.deepEqual(JSON.parse(unb64(h)), { typ: 'JWT', alg: 'ES256' });
  assert.deepEqual(JSON.parse(unb64(c)), { aud: 'https://web.push.apple.com', exp: now / 1000 + 12 * 3600, sub: 'https://csymvoul.github.io/expensiarmus/' });
  assert.equal(unb64(s).length, 64);
  const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, unb64(s), new TextEncoder().encode(`${h}.${c}`));
  assert.ok(ok);
  // The public key handed to browsers is the raw point: 65 bytes starting with 0x04, matching the key pair.
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  assert.deepEqual(unb64(publicKeyOf(privateJwk)), Buffer.from(raw));
});

test('the push request is empty, urgent and signed', async () => {
  const { privateJwk } = await keys();
  const req = await pushRequest(APPLE, { privateJwk, publicKey: publicKeyOf(privateJwk), subject: 'https://x.example/' });
  assert.equal(req.method, 'POST');
  assert.equal(req.url, APPLE);
  assert.match(req.headers.get('Authorization'), /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]{87}$/);
  assert.equal(req.headers.get('TTL'), '3600');
  assert.equal(req.headers.get('Urgency'), 'high');
  assert.equal((await req.arrayBuffer()).byteLength, 0);
});

// --- the Worker ---

function fakeKv(initial = []) {
  const kv = { data: JSON.stringify(initial), get: async () => kv.data, put: async (_k, v) => { kv.data = v; } };
  return kv;
}
const ORIGIN = 'https://csymvoul.github.io';
const post = (path, body, origin = ORIGIN) => new Request(`https://push.example${path}`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('the app registers and unregisters; other sites and bad data are refused', async () => {
  const env = { SUBS: fakeKv(), ALLOWED_ORIGINS: ORIGIN };
  let res = await handleRequest(post('/subscribe', sub()), env);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  assert.deepEqual(JSON.parse(env.SUBS.data), [sub()]);
  res = await handleRequest(post('/subscribe', sub({ time: '22:15' })), env);
  assert.deepEqual(JSON.parse(env.SUBS.data), [sub({ time: '22:15' })]);
  assert.equal((await handleRequest(post('/subscribe', sub(), 'https://evil.example'), env)).status, 403);
  assert.equal((await handleRequest(post('/subscribe', sub({ endpoint: 'https://evil.example/x' })), env)).status, 400);
  const preflight = await handleRequest(new Request('https://push.example/subscribe', { method: 'OPTIONS', headers: { Origin: ORIGIN } }), env);
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get('Access-Control-Allow-Headers'), /Content-Type/);
  assert.equal((await handleRequest(post('/unsubscribe', { endpoint: APPLE }), env)).status, 200);
  assert.deepEqual(JSON.parse(env.SUBS.data), []);
  assert.equal((await handleRequest(post('/nowhere', {}), env)).status, 404);
});

test('each run wakes the phones that are due, once, and forgets the ones that are gone', async () => {
  const { privateJwk } = await keys();
  const gone = `${APPLE}gone`;
  const later = `${APPLE}later`;
  const env = {
    SUBS: fakeKv([sub(), sub({ endpoint: gone }), sub({ endpoint: later, time: '23:00' })]),
    VAPID_PRIVATE_JWK: JSON.stringify(privateJwk), VAPID_SUBJECT: 'https://x.example/',
  };
  const sent = [];
  const send = async (req) => { sent.push(req.url); return new Response(null, { status: req.url === gone ? 410 : 201 }); };
  const now = new Date('2026-12-16T19:30:00Z'); // 21:30 in Athens
  assert.deepEqual(await sendDue(env, now, send), { sent: 1, gone: 1, failed: 0 });
  assert.deepEqual(sent.sort(), [APPLE, gone].sort());
  assert.deepEqual(JSON.parse(env.SUBS.data), [{ ...sub(), lastSent: '2026-12-16' }, sub({ endpoint: later, time: '23:00' })]);
  // Five minutes later nothing is sent again.
  sent.length = 0;
  assert.deepEqual(await sendDue(env, new Date('2026-12-16T19:35:00Z'), send), { sent: 0, gone: 0, failed: 0 });
  assert.deepEqual(sent, []);
});

test('a failed push is tried again on the next run', async () => {
  const { privateJwk } = await keys();
  const env = { SUBS: fakeKv([sub()]), VAPID_PRIVATE_JWK: JSON.stringify(privateJwk), VAPID_SUBJECT: 'https://x.example/' };
  const now = new Date('2026-12-16T19:30:00Z');
  assert.deepEqual(await sendDue(env, now, async () => new Response(null, { status: 503 })), { sent: 0, gone: 0, failed: 1 });
  assert.deepEqual(await sendDue(env, new Date('2026-12-16T19:35:00Z'), async () => { throw new Error('offline'); }), { sent: 0, gone: 0, failed: 1 });
  assert.deepEqual(await sendDue(env, new Date('2026-12-16T19:40:00Z'), async () => new Response(null, { status: 201 })), { sent: 1, gone: 0, failed: 0 });
  assert.equal(JSON.parse(env.SUBS.data)[0].lastSent, '2026-12-16');
});

// --- one entry per device ---

const DEV = 'b7f3c2e1-0a4d-4c55-9e21-6f8a2d9c0e11';

test('a device name must be short and plain; without one the address alone counts', () => {
  assert.equal(checkSubscription(sub({ device: DEV })).sub.device, DEV);
  assert.equal(checkSubscription(sub()).sub.device, undefined);
  assert.match(checkSubscription(sub({ device: 'x' })).error, /device name/);
  assert.match(checkSubscription(sub({ device: '<script>alert(1)</script>' })).error, /device name/);
});

test('a new address for a known device replaces the old one, keeping today\'s sent mark', () => {
  const old = { ...sub({ endpoint: `${APPLE}old`, device: DEV }), lastSent: '2026-12-16' };
  const other = sub({ endpoint: `${APPLE}tablet`, device: 'aaaaaaaa-other' });
  const list = upsert([old, other], sub({ endpoint: `${APPLE}new`, device: DEV, time: '21:30' }));
  assert.deepEqual(list, [{ ...sub({ endpoint: `${APPLE}new`, device: DEV, time: '21:30' }), lastSent: '2026-12-16' }, other]);
  // The same address registering with a device name (as after this update) takes that name.
  assert.deepEqual(upsert([sub()], sub({ device: DEV })), [sub({ device: DEV })]);
  // Two old entries for one device (the address changed twice) become one.
  const twice = upsert([sub({ endpoint: `${APPLE}1`, device: DEV }), other, sub({ endpoint: `${APPLE}2`, device: DEV })], sub({ endpoint: `${APPLE}3`, device: DEV }));
  assert.deepEqual(twice.map((s) => s.endpoint), [`${APPLE}3`, `${APPLE}tablet`]);
  // An unchanged registration leaves the list exactly as it was.
  const same = [other, { ...sub({ device: DEV }), lastSent: '2026-12-15' }];
  assert.deepEqual(upsert(same, sub({ device: DEV })), same);
  // Forgetting a device drops its entry even if the address in the request is no longer the stored one.
  assert.deepEqual(remove(list, `${APPLE}gone`, DEV), [other]);
});

test('re-registering without a change doesn\'t write to the store', async () => {
  const kv = fakeKv([sub({ device: DEV })]);
  let writes = 0;
  const put = kv.put;
  kv.put = async (k, v) => { writes++; return put(k, v); };
  const env = { SUBS: kv, ALLOWED_ORIGINS: ORIGIN };
  assert.equal((await handleRequest(post('/subscribe', sub({ device: DEV })), env)).status, 200);
  assert.equal(writes, 0);
  assert.equal((await handleRequest(post('/subscribe', sub({ device: DEV, time: '22:00' })), env)).status, 200);
  assert.equal(writes, 1);
  assert.equal((await handleRequest(post('/unsubscribe', { endpoint: `${APPLE}other`, device: DEV }), env)).status, 200);
  assert.deepEqual(JSON.parse(kv.data), []);
});
