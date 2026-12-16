// What the push Worker decides, kept apart from Cloudflare so it can be tested with plain Node.

/** Push services a subscription may point to (Apple, Google, Mozilla, Microsoft). Anything else is refused. */
export const PUSH_HOSTS = [/^web\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

/** At most this many phones/browsers; the Worker is for one person, this only stops misuse filling it up. */
export const MAX_SUBSCRIPTIONS = 20;

/** How long after the reminder time a late run may still send that day's owl. */
export const LATE_MINUTES = 60;

const isTime = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** A time zone the runtime knows, e.g. "Europe/Athens". */
export function isTimeZone(tz) {
  if (typeof tz !== 'string' || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** True when [endpoint] is an https URL on a known push service. */
export function isPushEndpoint(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.length > 1024) return false;
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  return url.protocol === 'https:' && PUSH_HOSTS.some((h) => h.test(url.hostname));
}

/** The registration the app sends: { endpoint, time: "21:30", tz: "Europe/Athens" }, or an error message. */
export function checkSubscription(body) {
  if (!body || typeof body !== 'object') return { error: 'Expected a JSON object.' };
  if (!isPushEndpoint(body.endpoint)) return { error: 'The endpoint must be an https address of a push service.' };
  if (!isTime(body.time)) return { error: 'The time must look like 21:30.' };
  if (!isTimeZone(body.tz)) return { error: 'Unknown time zone.' };
  return { sub: { endpoint: body.endpoint, time: body.time, tz: body.tz } };
}

/** The date ("2026-12-16") and minutes since midnight at [now] in time zone [tz]. */
export function localNow(now, tz) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

/** Should [sub] get its owl now? From its time until an hour later, once a day (its own day). */
export function isDue(sub, now) {
  const { date, minutes } = localNow(now, sub.tz);
  const [h, m] = sub.time.split(':').map(Number);
  const at = h * 60 + m;
  return sub.lastSent !== date && minutes >= at && minutes < at + LATE_MINUTES;
}

/** Adds or updates [sub] (matched by endpoint), keeping when it last got an owl. Null when the list is full. */
export function upsert(list, sub) {
  const old = list.find((s) => s.endpoint === sub.endpoint);
  if (old) return list.map((s) => (s === old ? { ...old, ...sub } : s));
  if (list.length >= MAX_SUBSCRIPTIONS) return null;
  return [...list, sub];
}

export const remove = (list, endpoint) => list.filter((s) => s.endpoint !== endpoint);

/** Origins allowed to register, from the comma-separated ALLOWED_ORIGINS setting. */
export const allowedOrigins = (setting) => String(setting ?? '').split(',').map((s) => s.trim()).filter(Boolean);
