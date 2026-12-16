// Expensiarmus push Worker (Cloudflare). It keeps the push addresses of the phones that turned on the evening
// owl, with their time and time zone, and every few minutes wakes the ones whose time has come. It never sees
// an expense: the phone writes the owl's words itself when the push arrives.
import { allowedOrigins, checkSubscription, isDue, isPushEndpoint, localNow, remove, upsert } from './rules.js';
import { pushRequest, publicKeyOf } from './vapid.js';

const KEY = 'subs';

const load = async (env) => JSON.parse((await env.SUBS.get(KEY)) ?? '[]');
const store = (env, list) => env.SUBS.put(KEY, JSON.stringify(list));

function cors(origin) {
  return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' };
}

const reply = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

/** POST /subscribe { endpoint, time, tz } and POST /unsubscribe { endpoint }, from the app's own address only. */
export async function handleRequest(request, env) {
  const origin = request.headers.get('Origin') ?? '';
  if (!allowedOrigins(env.ALLOWED_ORIGINS).includes(origin)) return reply(403, { error: 'Not allowed from here.' });
  const headers = cors(origin);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return reply(405, { error: 'Use POST.' }, headers);
  const path = new URL(request.url).pathname;
  let body;
  try {
    body = await request.json();
  } catch {
    return reply(400, { error: 'Expected JSON.' }, headers);
  }
  if (path === '/subscribe') {
    const { sub, error } = checkSubscription(body);
    if (error) return reply(400, { error }, headers);
    const before = await load(env);
    const list = upsert(before, sub);
    if (!list) return reply(409, { error: 'Too many devices registered.' }, headers);
    // The app re-registers each time it opens; only write when something changed.
    if (JSON.stringify(list) !== JSON.stringify(before)) await store(env, list);
    return reply(200, { ok: true, time: sub.time, tz: sub.tz }, headers);
  }
  if (path === '/unsubscribe') {
    if (!isPushEndpoint(body?.endpoint)) return reply(400, { error: 'Unknown endpoint.' }, headers);
    await store(env, remove(await load(env), body.endpoint, body.device));
    return reply(200, { ok: true }, headers);
  }
  return reply(404, { error: 'Not found.' }, headers);
}

/** Every few minutes: wake each phone whose reminder time has come, once a day; forget the ones that are gone. */
export async function sendDue(env, now = new Date(), send = (req) => fetch(req)) {
  const list = await load(env);
  const keys = { privateJwk: JSON.parse(env.VAPID_PRIVATE_JWK), subject: env.VAPID_SUBJECT };
  keys.publicKey = publicKeyOf(keys.privateJwk);
  let changed = false;
  const kept = [];
  const report = { sent: 0, gone: 0, failed: 0 };
  for (const sub of list) {
    if (!isDue(sub, now)) {
      kept.push(sub);
      continue;
    }
    let res;
    try {
      res = await send(await pushRequest(sub.endpoint, keys, now.getTime()));
    } catch (err) {
      console.log(`push to ${new URL(sub.endpoint).hostname} threw: ${err?.message ?? err}`);
      res = null;
    }
    if (res && (res.status === 404 || res.status === 410)) {
      // The phone turned notifications off or the bookmark was removed: forget it.
      changed = true;
      report.gone++;
      continue;
    }
    if (res && res.ok) {
      kept.push({ ...sub, lastSent: localNow(now, sub.tz).date });
      changed = true;
      report.sent++;
    } else {
      // Say why (the push service's status and reason), for `wrangler tail`; try again on the next run, within the hour.
      if (res) console.log(`push to ${new URL(sub.endpoint).hostname} refused: ${res.status} ${(await res.text().catch(() => '')).slice(0, 300)}`);
      kept.push(sub);
      report.failed++;
    }
  }
  if (changed) await store(env, kept);
  if (report.sent || report.gone || report.failed) console.log(`owls: ${JSON.stringify(report)}`);
  return report;
}

export default {
  fetch: (request, env) => handleRequest(request, env),
  scheduled: (event, env, ctx) => ctx.waitUntil(sendDue(env, new Date(event.scheduledTime))),
};
