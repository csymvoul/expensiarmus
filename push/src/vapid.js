// VAPID: proving to Apple's (or Google's) push service that the push comes from the holder of the app's key.
// The push carries no message (the phone writes the owl itself), so nothing needs encrypting: only a signed token.

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const text = (s) => new TextEncoder().encode(s);

/** A signed VAPID token (an ES256 JWT) for the push service of [endpoint], valid for 12 hours. */
export async function vapidToken(privateJwk, endpoint, subject, now = Date.now()) {
  const key = await crypto.subtle.importKey('jwk', privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const header = b64url(text(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64url(text(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })));
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text(`${header}.${claims}`));
  return `${header}.${claims}.${b64url(signature)}`;
}

/** The request that wakes one phone: an empty push, urgent, kept for an hour if the phone is off. */
export async function pushRequest(endpoint, { privateJwk, publicKey, subject }, now = Date.now()) {
  const token = await vapidToken(privateJwk, endpoint, subject, now);
  return new Request(endpoint, {
    method: 'POST',
    headers: { Authorization: `vapid t=${token}, k=${publicKey}`, TTL: '3600', Urgency: 'high', 'Content-Length': '0' },
  });
}

/** The public key as the browser wants it (the uncompressed point, base64url), from a private JWK. */
export function publicKeyOf(jwk) {
  const raw = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));
  return b64url(Uint8Array.from([4, ...raw(jwk.x), ...raw(jwk.y)]));
}
