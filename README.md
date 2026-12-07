# Liq Alarm

A phone alarm for Jupiter Perps traders on Solana. It watches your open positions and alerts your phone before you get liquidated. Built for the Superteam x CoinGecko Long Tail hackathon, Seeker Mobile track.

Download: [latest APK on GitHub Releases](https://github.com/plainapitools/liq-alarm/releases/latest) (`liq-alarm-v1.10.0.apk`).

Demo video (2:28): https://youtu.be/-5_gnhac9W8

| Positions and odds | Alarm fires in the background | Arm alarm (any wallet) | Wallet sign screen |
| --- | --- | --- | --- |
| ![positions](docs/positions.png) | ![background alarm](docs/background-alarm.png) | ![arm alarm](docs/arm-alarm.png) | ![fake wallet sign](docs/fake-wallet-sign.png) |

## What it does

- Connect a wallet with Mobile Wallet Adapter, or watch any Solana address (paste it, or tap one of two real large Jupiter Perps traders to see real data in one tap).
- Lists the owner's open Jupiter Perps positions: market, side, size, entry, liquidation price, distance to liquidation.
- Odds from CoinGecko hourly candles: how often price moved that far in one hour over the last 30 days. If your liquidation is more than 10% away, it shows the real worst 1-hour and worst 24-hour move in the risky direction over 30 days.
- Funding rate and open interest across the biggest centralized-exchange perps (CoinGecko derivatives, open-interest weighted, cached 5 min). CoinGecko gives no funding interval per venue, so the rate is shown "per funding period, venues differ". Longs are called crowded only above about +0.03%, shorts below about -0.01%, else near neutral.
- Crowd levels: nearby prices where many other traders get liquidated, before yours.
- Alarm: a background check about every 15 minutes, and a local notification when distance to liquidation drops under your threshold or price nears one of the 3 biggest crowd clusters on your side. The alarm tab shows "Alarm on" and lets you turn it off.
- One tap to close or reduce a position. Jupiter's perps API builds the transaction and your wallet signs it through MWA, on mainnet. Your wallet shows the exact transaction before you approve.
- "Arm alarm" signs a Sign-In With Solana message with the connected wallet. The backend verifies the ed25519 signature (`POST /api/arm`, stores nothing) and the app shows "signature verified". Works for any wallet, including ones with no positions. No funds move.
- Risk tier compares your distance to liquidation with the worst real 1-hour and 24-hour moves of the last 30 days: CRITICAL (red, pulsing) if under 5% or under 0.6x the worst 24-hour move, AT RISK (orange) if closer than the worst 24-hour move, WATCH (yellow) if under 30% and within 2x of it (or 3x the worst 1-hour move), else SAFE (green).
- Mainnet only (Jupiter Perps is mainnet only). One app identity for connect, sign-in and transactions, so the close flow reuses the wallet authorization.
- Shows the connected wallet's `.skr` domain and a "Seeker Genesis Token holder" badge when present.

## Why it needs to be on a phone

A liquidation warning matters when you are away from the screen. A phone gives you background checks, notifications that reach you anywhere, and a wallet already on the device for the one-tap close.

## How CoinGecko API is used

CoinGecko is the data core. The key stays on our backend (a small Vercel proxy), never in the APK.

- Price and 24h change: `/simple/price`.
- 30-day hourly OHLC: `/coins/{id}/ohlc?days=30&interval=hourly`. Used for the bad-hour odds and the worst 1-hour and 24-hour moves.
- Derivatives: `/derivatives`. Funding rate and open interest for the top perps per coin (SOL, ETH, BTC), shown on every position.
- "Price data by CoinGecko" attribution appears on every screen that shows prices or charts.

Backend repo: https://github.com/plainapitools/liq-alarm-api (`/api/market`, `/api/positions`, `/api/crowd`, `/api/tx/decrease`). Live at https://liq-alarm-api.vercel.app.

## How Solana Mobile is used

- Built from the Solana Mobile Expo template (React Native, Expo, `@solana/kit`, Mobile Wallet Adapter through `@wallet-ui/react-native-kit`). Native UI, no webview.
- MWA connect and reconnect.
- MWA Sign-In With Solana for "Arm alarm".
- MWA sign transaction for the Jupiter Perps decrease/close transaction. Position data and the unsigned transaction come from Jupiter's perps API (`perps-api.jup.ag/v2`).
- Seeker features: `.skr` domain lookup and Seeker Genesis Token badge.
- Tested with the MWA Fake Wallet. A "Dev signing" switch (Alarm tab, off by default, labelled testing only) lets you open the sign screen for a position you only watch, for demos. A wallet cannot sign for an address it does not own, so it is only for seeing the sign screen.

## Built during the hackathon

All code in this repo and in the backend repo is new and was written starting Dec 6, 2026. The crowd-levels data comes from a snapshot of Liquidation Wall, an earlier separate project by the same author. This app is new code. What is new here: the phone alarm, background checks, notifications, one-tap close, bad-hour odds, CEX funding view, and the wallet flows.

## Install the APK

1. On your Android phone open the [latest release](https://github.com/plainapitools/liq-alarm/releases/latest) and download `liq-alarm-v1.10.0.apk`.
2. Allow "Install unknown apps" for your browser when Android asks.
3. Open Liq Alarm. Tap a trader chip to see real positions, or connect your wallet.
4. On the Alarm tab tap Arm alarm, then Turn alarm on. "Send test alert" always sends one real notification: an alert if a position is under your threshold, otherwise a test line with your nearest position and its real distance.

## Build from source

You need Node 20+, JDK 21 and the Android SDK (NDK 27, CMake 3.22).

```
git clone https://github.com/plainapitools/liq-alarm
cd liq-alarm
npm install
npx expo prebuild -p android --no-install     # generates android/ (not committed)
cd android
echo "sdk.dir=/path/to/android-sdk" > local.properties
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64
```

The APK lands in `android/app/build/outputs/apk/release/`. The JS is bundled, no Metro needed.

`plugins/with-release-signing.js` is an Expo config plugin, so it survives `prebuild --clean`. It turns off R8 minify (which breaks WorkManager at launch) and signs the release with your own keystore if these Gradle properties are set, for example in `~/.gradle/gradle.properties`: `LIQ_STORE_FILE`, `LIQ_STORE_PASSWORD`, `LIQ_KEY_ALIAS`, `LIQ_KEY_PASSWORD`. Without them it signs with the debug key.

The app uses https://liq-alarm-api.vercel.app by default. To use your own backend, set `EXPO_PUBLIC_API_BASE` (see [`.env.example`](.env.example)). To run the backend yourself, copy `.env.example` to `.env.local` in the backend repo, set `COINGECKO_PRO_KEY`, and run `npm run dev`.

## Limits, stated honestly

- Android background checks run about every 15 minutes at best, and later in battery saver. This is not real time.
- Jupiter Perps SOL, ETH and BTC only.
- Tested on an Android 34 emulator with the Fake Wallet. Not yet tested on a physical Seeker.
- The close transaction was taken to the wallet sign screen but not sent on mainnet from the emulator.
- Crowd levels come from a snapshot, not a live feed.

## License

MIT, see [LICENSE](LICENSE).
