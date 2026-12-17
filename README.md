# Expensiarmus

A personal, wizard-themed app for tracking monthly spending in euros: a native Android app, a web app anyone can add to their iPhone home screen, and an iPhone app for personal use (installed with AltStore). Think of it as an enchanted expense report on parchment. Everything is stored on the phone; there is no account or server. The only internet use is the Android app's update check, which asks GitHub for the latest release (and downloads it if you choose to update); nothing about your expenses is sent.

## What it does

- **Quick add.** A number pad and big category tiles: type the amount, pick a tile, then tap the gold ✓ at the top (with Undo). You type the title yourself or pick a favourite. Up to five **favourites** fill in the title, category and split in one tap; they are starred on an expense or managed in Settings → Favourites. The full form ("More details") shows them too and saves with the same ✓.
- **Record expenses** with a date, title, amount (€) and one of seven categories: Home (rent and shared building costs), Super market, Entertainment, Bills, Shopping (shoes, clothes, jewellery…), Transport (fuel, tickets for planes, trains, the metro and buses, taxis, parking), Other.
- **Food subgroups.** An Entertainment expense can be marked as food: *Delivery*, *Dine out* or *Day-to-day* (e.g. a coffee at work).
- **Split expenses.** Mark an expense as shared and set your percentage (50-50 by default). Only your share counts toward totals, charts and goals; the full amount is still shown.
- **Expense view.** Tapping an expense shows it read-only (amounts, date, category, food type, split); Amend opens the edit form.
- **Monthly overview.** Total spent, a donut chart and table per category (tap a slice to highlight that category), a food breakdown and the month's latest 5 expenses. "Show all" opens the month's full list, with or without trip expenses: a folding "By vault" card (a line per category with its amount and share, and the food types under Entertainment), then the days, each showing its count and total and opening to its expenses when tapped. Browse month by month; "Back to" the current month is one tap away.
- **Annals.** Totals per year and for all time: a month-by-month or year-by-year bar chart, monthly average, comparison with the previous year, biggest expense, and the category and food breakdowns for the period.
- **Calendar.** The month at a glance (total, change from the month before up to the same day, number of expenses, average a day, busiest day), then a month grid showing what you spent each day, with busier days in deeper ink. Move through months with the month switcher at the top. Tap a day to see its expenses.
- **Category pages.** Tap a category, or a food subgroup, to see its expenses grouped by month with monthly totals: from the Ledger, that month's; from Annals by year, that year's; from Annals all time, all of them.
- **Search.** Find expenses by part of the title, by category or food-type name, and/or by picking categories. Case and Greek accents are ignored.
- **Goals (Protego).** Set a goal for the whole month (everything you spend), and/or for the categories you want to watch, for the month you're viewing, or for that month and every month after. Progress bars turn amber at 80% and red when over, and the app warns you at 80% and when a goal is passed (a notification on Android and in the iPhone app, a card on github.io).
- **Trips (Portkeys).** Plan trips with their dates and an optional total budget (Settings → Trips). While a trip is on it is ticked when you record; its expenses keep their category and still count in their month, category and wards. Annals → Trips shows each trip: total against the budget, per day, per category and its expenses. Category pages can show a category with or without trip expenses.
- **End-of-month owl.** On the 1st, the Ledger shows last month in one line ("October: €1,240.00, 8% less than September, most went to Diagon Alley.") until you dismiss it, and on Android and in the iPhone app the evening owl brings the same line as a second notification.
- **Evening reminder.** A notification each evening (21:30 by default, any time in Settings) reminds you to record the day's expenses and shows the day's count and total and where the month stands ("Today: 3 expenses, €67.00 · December: €1,167.00, 78% of your ward"). Tap it to open the app. It can be turned off or moved in Settings, and a banner warns if notifications are switched off for the app.
- **Tabs:** Ledger, Calendar, Annals, Protego (goals) and Settings are always one tap away.
- **Settings:** reminder on/off and time, wizard words or plain words, number format (€1,234.56 or 1.234,56 €), theme, and CSV export (Geminio).
- **Home-screen widget (Android and the iPhone app):** this month's total, the trip you are on ("✦ Rome · day 3 of 9 · €60.00 of €500.00"), up to three goal bars and a quill for Quick add, all with the app's painted emblems. On iPhone it comes in a small size (total, trip and the first ward) and a medium one (everything, with the ➕).
- **CSV export** of all expenses for backup or analysis, with each expense's trip by name.
- **Import (Apparate):** bring expenses in from a CSV, either a Geminio backup or a spreadsheet with the same columns (comma or semicolon separated, dates as 2026-11-22 or 22/11/2026). You see what will be added first; rows already in the ledger are skipped and rows that can't be read are listed with the reason. A `trip` column ties rows to the trip of that name, and a name the app doesn't know becomes a new trip spanning those rows' dates.
- **Updates (Android):** once a day the app checks GitHub for a newer version and sends a notification. Settings → Updates downloads it and opens Android's installer, where you tap Update; your data is kept.
- **Wizard look:** parchment, burgundy and gold by day; a candle-lit castle theme in dark mode. Cards are framed in gold with corner sparkles, headings use the Cinzel font, and each category, food type and tab has a painted gold-on-burgundy emblem; each category also has a wizarding nickname (Shopping is *Diagon Alley*). The wording is full of spells: Accio to search, Protego for goals, Evanesco to delete.

## iPhone: the web app

The same app also runs as a web app at **https://csymvoul.github.io/expensiarmus/**. Open it in Safari, tap **Share → Add to Home Screen**, and it gets its own icon, opens full screen and works offline. It has the same features and look as the Android app. The evening owl comes as a **push notification** once turned on in ⚙️ Settings → Owl reminder (iOS 16.4 or later, from the home-screen app only): iPhones don't let web apps schedule their own notifications, so a small Cloudflare Worker (`push/`) wakes the app at the chosen time and the app writes the owl's words itself from the data on the phone. Without it, Settings explains how to set a daily reminder in the iPhone Reminders app. There is no widget for the web app (iOS gives home-screen web apps none). Data stays on the phone (in Safari's storage for the app), and nothing syncs between phones.

## iPhone: the app (archived)

No longer built or used since 2026-12-17: the iPhone runs the web app above. The code is kept in [archive/ios/](archive/ios/README.md). It was a small native iPhone app that bundles the same web app and adds what a web page can't do: a real **21:30 notification** (same wording as on Android, scheduled for the next 30 evenings and refreshed whenever the data changes or the app opens), CSV export through the iPhone share sheet, a **home-screen widget** (the web app hands it the month's summary, which the app keeps in an App Group the widget reads), and a backup copy of the data in the app's Documents folder (visible in the Files app). It was installed on one's own iPhone with a free Apple ID through AltStore.

## Logo

A gold coin pouch with a sparkling wand on burgundy (`art/logo.jpg`). `art/make-icons.swift` turns it into every app icon: the Android launcher icon, the iPhone app icon and the web app's icons.

The category, food, tab and Settings emblems are painted pictures (`art/emblems-categories.jpg`, `art/emblems-tabs.jpg`, `art/emblems-settings.jpg`, `art/emblem-search.jpg`), cut into 192-pixel squares by `art/cut-emblems.swift`. The top bar of the Ledger shows the coin pouch cut from the logo. Accio's magnifying glass has no badge: `art/cut-glyph.swift` lifts it off its background in a bronze shade for the light theme and a gold one for the dark theme.

## How it works

- Kotlin + Jetpack Compose (Material 3), single activity, minimum Android 8.0 (API 26).
- Amounts are stored as whole cents so totals never drift; a split share is rounded half up to the cent.
- All data lives in one JSON file in the app's private storage (`files/expenses.json`). Writes are atomic. An unreadable file is kept as a backup instead of being overwritten.
- The reminder is an exact `AlarmManager` alarm (inexact only if Android doesn't allow exact ones), re-armed after it fires, after a reboot, after clock/time-zone changes and when the exact-alarm permission changes.
- Code layout (`app/src/main/java/com/csymvoul/expenses/`):
  - `model/`: `Expense`, `Category`, `FoodType`, `Goals`, `AppData`
  - `domain/`: `Money`, `MonthlySummary` / `FoodSummary`, `PeriodSummary` (year and all time), `ExpenseQueries` (calendar, category, search), `Reminder` (timing and text), `CsvExporter`
  - `data/`: `ExpenseStore` (JSON file)
  - `reminder/`: alarm scheduling and the notification receiver
  - `ui/`: view model, screens (month, calendar, annals, category, search, add/edit, goals), theme and components
- Unit tests for all of `model/`, `domain/` and `data/` are in `app/src/test/`.
- The web app (`web/`) is plain HTML, CSS and JavaScript modules with no build step. Its logic (`web/js/model.js`, `money.js`, `summary.js`, `queries.js`, `csv.js`, `store.js`) mirrors the Kotlin code and uses the same data format; `app.js` draws the screens. It stores data in `localStorage` and works offline through a service worker (`web/sw.js`). Its tests run with Node's built-in test runner (`web/test/`). `web/js/reminder.js` works out the 21:30 reminders for the iPhone app and, through the owl box (`web/js/owlbox.js`, a small IndexedDB store the service worker can read), for the web app's push owl (`web/js/push.js`).
- The push Worker (`push/`) is a Cloudflare Worker with no dependencies: it keeps each device's push address, reminder time and time zone (never an expense), and every 5 minutes sends an empty, VAPID-signed push to the devices whose time has come. Its tests run with Node (`push/test/`).
- The archived iPhone app (`archive/ios/`) is SwiftUI with a `WKWebView` that serves the bundled `web/` folder from an `expensiarmus://` address. The page talks to Swift through a message handler (`Shell.swift`): `schedule` (notifications, `OwlScheduler.swift`), `save` (backup file, `Backup.swift`) and `share` (share sheet). The Xcode project is generated from `archive/ios/project.yml` with XcodeGen.
- The Cinzel font is licensed under the SIL Open Font License; see [licenses/Cinzel-OFL.txt](licenses/Cinzel-OFL.txt).

## More

- [DEPLOYMENT.md](DEPLOYMENT.md): building the APK and installing it on the phone
- [CHANGELOG.md](CHANGELOG.md): changes, fixes and known issues
- [IDEAS.md](IDEAS.md): options considered and set aside, kept for later
