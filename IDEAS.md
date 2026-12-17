# Ideas

Options that were considered and set aside, kept for later. Newest first.

## A widget for the web app on iPhone (2026-12-17)

The web app can't have a real widget (iOS gives home-screen web apps none). Instead, the evening owl now also says where the month stands. Set aside:

- **A widget through a widget app (e.g. Scriptable), fed through the owl server.** The app would upload a small summary (month total, ward bars, the trip on) to the push Worker under a per-device key; a Scriptable widget would fetch and draw it like the Android widget. Set aside: the monthly totals, wards and trip would be stored on Cloudflare (today no expense data leaves the phone); tapping it can't open the home-screen app (iOS opens a Safari tab with separate data); it only refreshes every 15–60 minutes and needs a third-party app and a pasted script.

## Evening owl and widget on the new iPhone (2026-12-16)

The new iPhone has no Developer Mode, so the AltStore app (notifications, widget, backup) can't be installed; the web app gets its owl by push from a Cloudflare Worker instead. Set aside:

- **Turn on Developer Mode on the new iPhone and keep using the AltStore app.** Would bring back everything (notifications, widget, Apple Pay shortcut) with no new code. Set aside: not wanted on the new phone.
- **Apple Developer Program ($99 a year), installed through TestFlight.** The same native app with no Developer Mode and no weekly refresh, so also the widget. Set aside for now: the yearly cost.
- **GitHub Actions as the push sender** (a scheduled workflow instead of the Cloudflare Worker). No new account, but GitHub often runs scheduled workflows 5–30 minutes late. Set aside for the Worker's punctuality.
- **Only the Reminders app** (no new code). Free and reliable, but it doesn't know whether anything was recorded. Kept as the fallback advice in Settings.
- **A widget for the web app.** Not possible: iOS gives home-screen web apps no widgets, and no other app can read the web app's data.

## Recording card payments automatically (2026-11-30)

Ways to have card payments arrive in Expensiarmus to confirm (category, food type, split and trip still chosen by hand). None picked yet.

- **iPhone: Apple Pay through Shortcuts.** The Shortcuts "Transaction" automation (iOS 17+) gives the amount, merchant and card of each Apple Wallet payment; a shortcut opens Quick add filled in. Only Apple Pay payments, and only the native app can be opened this way (not the home-screen web app, which shortcuts open in Safari with separate data).
- **Android: reading payment notifications** from Google Wallet and the bank apps (notification access) into an "Owl's inbox" to confirm, guessing the category from the merchant. Needs real notification examples per bank; breaks if a bank changes its wording.
- **Open banking (PSD2)** through an aggregator (e.g. Enable Banking, Tink; GoCardless Bank Account Data reportedly stopped new sign-ups). Complete, but needs a small server for the keys, the data passes through the aggregator, and consent must be renewed every 90–180 days.
- **Bank statement import** in Apparate: read the bank's own CSV export once a month, skipping what is already recorded. Simple and reliable, but manual.
- Not possible: Apple's FinanceKit (Wallet transactions for apps) covers only some US/UK accounts and needs an Apple entitlement a sideloaded or web app can't get.
