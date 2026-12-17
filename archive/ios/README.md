# Expensiarmus iPhone app (archived)

**Archived on 2026-12-17: no longer built or used.** The new iPhone has no Developer Mode, so AltStore can't install the app; the iPhone runs the web app (https://csymvoul.github.io/expensiarmus/) from the home screen instead, and its evening owl comes by web push from the Cloudflare Worker in `push/`. The code is kept here in case a native app is wanted again (for example through the Apple Developer Program and TestFlight, see `IDEAS.md`).

What it was: a SwiftUI app with a `WKWebView` that bundles the `web/` folder (served from an `expensiarmus://` address) and adds what a web page can't do: real 21:30 notifications scheduled on the phone, the iPhone share sheet for CSV export, a backup copy of the data in the app's Documents folder, and a WidgetKit home-screen widget fed through an App Group. The page talks to Swift through a message handler (`Shell.swift`); the web app still sends those messages when it runs inside the app, so it would work again as it was. The Xcode project is generated from `project.yml` with XcodeGen; `build-ipa.sh` still builds it from this folder.

## Build and install (as it was)

The app in `archive/ios/` is installed on your own iPhone with **AltStore**, which signs it with a free Apple ID and renews the signature before the 7-day limit.

### Requirements

- **Xcode** from the Mac App Store. Open it once and let it install the iOS components.
- **XcodeGen**: `brew install xcodegen`
- **AltServer** for Mac and **AltStore** on the iPhone, from https://altstore.io (follow their install guide; it needs your Apple ID, and many people use a separate free Apple ID for this).

### Build

```bash
archive/ios/build-ipa.sh
```

This generates the Xcode project, builds the app with the current `web/` folder inside, and writes an unsigned `archive/ios/Expensiarmus.ipa`. AltStore signs it when installing. Run the Swift unit tests with:

```bash
cd ios && xcodegen generate && xcodebuild test -project Expensiarmus.xcodeproj -scheme Expensiarmus -destination 'platform=iOS Simulator,name=iPhone 16'
```

(Pick any installed simulator for the name.)

### Install

1. Start **AltServer** on the Mac.
2. Get `archive/ios/Expensiarmus.ipa` onto the iPhone (AirDrop or Files), open it with **AltStore**, and let it install.
3. If iOS asks: turn on **Settings → Privacy & Security → Developer Mode**, and trust your Apple ID under **Settings → General → VPN & Device Management**.
4. Open Expensiarmus and allow notifications for the 21:30 owl.

### Keep it from expiring (automatic)

A free Apple ID signature lasts 7 days. AltStore renews it in the background whenever the iPhone and the Mac are on the same Wi-Fi with AltServer running. To make that reliable:

- iPhone: **Settings → General → Background App Refresh** on for AltStore; avoid leaving Low Power Mode on all the time.
- iPhone: **Shortcuts → Automation → New → Charger → Is Connected → Run Immediately**, action **AltStore: Refresh All**. Every night on charge at home it renews the app.
- Mac: keep AltServer running and let the Mac stay awake on power (**System Settings → Battery/Energy → Prevent automatic sleeping when the display is off**), at least overnight.

### The widget

The app carries a home-screen widget (a WidgetKit extension, `com.csymvoul.expensiarmus.widget`) that shares data with the app through the App Group `group.com.csymvoul.expensiarmus`. `build-ipa.sh` signs both ad hoc with their entitlements so AltStore sees the App Group and asks for it when it signs them with your Apple ID; if AltStore renames the group, the app and the widget read the new name from their own provisioning profile.

- The widget needs its own App ID, which counts toward the free account's limit (10 App IDs a week). If AltStore asks whether to keep the app's extensions, choose **Keep**; without them the app works as before, just without the widget.
- Open the app once after installing (it fills the widget), then long-press the home screen → **+** → Expensiarmus → The Ledger (small or medium).

 it just won't open until AltStore refreshes it (open AltStore → My Apps → Refresh All with the Mac nearby). Your data is kept.

### Updating

Build again with `archive/ios/build-ipa.sh`, AirDrop the new `.ipa` to the iPhone and install it through **AltStore → My Apps → +** (not AltServer's "Sideload .ipa", which can create a new certificate and make iOS ask to trust the developer again). Bump `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION` in `archive/ios/project.yml` for each update. The data stays in the app (and in its backup file).

### Old web address

Until 1.8 the repository was called `expenses-app`, so the web app lived at https://csymvoul.github.io/expenses-app/. A separate small repository, `csymvoul/expenses-app`, now holds only a forwarding page (and an offline worker that removes the old installed copy), so old links and home-screen icons open https://csymvoul.github.io/expensiarmus/. Saved expenses carry over, because both addresses are on the same site and share its storage.
