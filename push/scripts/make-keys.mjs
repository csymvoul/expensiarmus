// Makes the VAPID key pair once. The private half goes to .vapid-private.json (git-ignored), to be stored as
// the Worker's secret; the public half is printed, for web/js/push-config.js. Run: npm run keys
import { existsSync, writeFileSync } from 'node:fs';
import { publicKeyOf } from '../src/vapid.js';

const file = new URL('../.vapid-private.json', import.meta.url);
if (existsSync(file)) {
  console.error('.vapid-private.json already exists; delete it first to make new keys (phones would need to turn notifications on again).');
  process.exit(1);
}
const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
writeFileSync(file, JSON.stringify(jwk), { mode: 0o600 });
console.log(`Public key for web/js/push-config.js:\n${publicKeyOf(jwk)}`);
