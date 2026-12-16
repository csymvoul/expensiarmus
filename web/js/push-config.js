// Where the evening owl's pushes come from (push/ in the repository, a Cloudflare Worker).
// worker: the Worker's address once deployed (empty: the web app keeps the Reminders-app advice instead).
// publicKey: the public half of the VAPID key pair; the private half is the Worker's secret.
export const PUSH = {
  worker: 'https://expensiarmus-push.expensiarmus-owl.workers.dev',
  publicKey: 'BPeYBYvhl54vhEEuTTsKsWE3uFKolzqb57zR9udhtWosTWlT6aAiDZXm9PxkT3WJ2yv60XMMknDTBi2msGccLow',
};
