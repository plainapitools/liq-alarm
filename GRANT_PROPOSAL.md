# Liq Alarm
### Solana Mobile Builder Grant Proposal

An Android app for Seeker that warns Jupiter Perps traders before they are liquidated, and lets them close or reduce the position with one tap, signed in their own wallet.

---

## 1. Summary

Perps traders get liquidated when they are away from the screen. Liq Alarm runs on the phone, checks the trader's open Jupiter Perps positions in the background, and sends a notification when the liquidation price is close or when price nears a level where many other traders get liquidated. From the notification the trader can close or reduce the position. Jupiter's perps API builds the transaction, and the wallet signs it through Mobile Wallet Adapter (MWA).

The app is built, open source (MIT) and released as a signed APK. It has been tested on an Android 34 emulator with the MWA Fake Wallet. It has not yet been tested on a physical Seeker. This grant funds the step from "working on an emulator" to "released on the Solana dApp Store, tested on real devices, faster, more venues, and reusable by other Seeker apps."

**Requested amount: $10,000** (the lowest range on the form is $10,000 to $20,000), in three milestones.

---

## 2. Applicant

Individual solo builder based in Georgia (the country). X: @pointblankpress. GitHub: plainapitools. Contact details are in the grant form.

I work with AI coding agents. I say this plainly because it explains why one person can ship the scope below for this budget: the agents write much of the first-pass code, and I design, test, review and release it.

What I have shipped on Solana, all MIT-licensed and live: Bag Check (real exit value of a token position from live Jupiter quotes), Liquidation Wall (where Solana perp positions get liquidated), and Liq Alarm. I have no user base for any of them and do not claim one.

---

## 3. The problem

A leveraged position can be liquidated in minutes. A trader who is asleep, at work, or on a train cannot watch a chart. Desktop dashboards do not help in that moment, and a price alert on a spot price does not know where this trader's liquidation is, how far away it is in percent, or how often price moved that far in one hour recently.

What the trader needs is on the phone already: notifications that reach them anywhere, background execution, and a wallet that can sign a close.

---

## 4. What is already shipped

All of this exists today and can be checked.

| Item | Where |
|---|---|
| App repo (React Native, Expo, MIT) | github.com/plainapitools/liq-alarm |
| Demo video (2 min, wallet flow) | https://youtu.be/-5_gnhac9W8 |
| Signed APK release (v1.10.0) | github.com/plainapitools/liq-alarm/releases/latest |
| Backend repo (small Vercel proxy, MIT) | github.com/plainapitools/liq-alarm-api |
| Backend, live | https://liq-alarm-api.vercel.app |
| Digital Asset Links file | https://liq-alarm-api.vercel.app/.well-known/assetlinks.json (served, HTTP 200, lists package `fun.liqalarm.app` and the release certificate) |

What the app does today:

- Connect a wallet with MWA, or watch any Solana address (paste it, or tap one of two real large Jupiter Perps traders to see real data).
- List the owner's open Jupiter Perps positions: market, side, size, entry, liquidation price, distance to liquidation.
- Odds from CoinGecko hourly candles: how often price moved that far in one hour over the last 30 days, plus the real worst 1-hour and worst 24-hour move. Risk is colour-coded against those moves.
- CoinGecko derivatives data: funding rate and open interest for the biggest perps venues.
- Crowd liquidation levels: nearby prices where many other traders get liquidated. These come from a snapshot of Liquidation Wall (Jupiter Perps and Pacifica), not a live feed. The card shows the data age.
- Background alarm about every 15 minutes (Android's minimum for background work), with a local notification when distance to liquidation falls under the user's threshold or price nears one of the three biggest crowd clusters on the user's side.
- One-tap close or reduce: Jupiter's perps API (`perps-api.jup.ag/v2`) returns an unsigned transaction and the wallet signs it with MWA on mainnet.
- "Arm alarm": Sign-In With Solana through MWA. The backend verifies the ed25519 signature, stores nothing, and the app shows "signature verified". No funds move.
- `.skr` domain and "Seeker Genesis Token holder" badge for the connected wallet.
- No API key in the APK. The CoinGecko key stays on the backend.

Honest limits today:

- Tested on an Android 34 emulator with the MWA Fake Wallet. Not yet tested on a physical Seeker, so the `.skr` name, the Genesis Token badge and Seed Vault signing are untested on real hardware.
- The close transaction was taken to the wallet sign screen but was not sent on mainnet from the emulator.
- Background checks run about every 15 minutes at best, and later in battery saver. This is not real time. Fixing that is milestone 2.
- Jupiter Perps SOL, ETH and BTC markets only.
- Crowd levels are a snapshot.
- Not yet on the dApp Store.
- No users and no download numbers worth reporting.

The app was first built for the Superteam x CoinGecko Long Tail hackathon (Seeker track). No result yet.

---

## 5. Why it needs to be mobile-only

The product is a warning that reaches you when you are not looking at a screen. That needs three things only a phone gives together:

1. Background work and notifications that reach the person anywhere.
2. A wallet on the same device, so the answer to a warning (close or reduce) is one tap and one signature, not a trip to a desktop.
3. A hardware-backed key (Seed Vault on Seeker) that signs the close without the key leaving secure storage.

A web page cannot do the first, and a desktop app cannot do the second or third in the moment that matters.

---

## 6. Solana Mobile Stack use

| Component | Use in Liq Alarm | State |
|---|---|---|
| Mobile Wallet Adapter | Connect and reconnect, Sign-In With Solana for "Arm alarm", sign transaction for the Jupiter Perps close or reduce. One app identity for all three, so the close flow reuses the wallet authorization. | Built. Tested with Fake Wallet on emulator. |
| Verified app identity (Digital Asset Links) | The identity is `https://liq-alarm-api.vercel.app`, package `fun.liqalarm.app`. The `assetlinks.json` file is served with the release signing certificate fingerprint, so wallets can verify the caller. | File served. Wallet-side verification on real wallets still to confirm on a Seeker (milestone 1). |
| Seed Vault | Reached through MWA when the user's wallet is Seed Vault Wallet on Seeker. The app never touches keys. The user approves the exact close transaction in the wallet. | Not yet tested on a Seeker (milestone 1). |
| `.skr` domain and Seeker Genesis Token | Shown on the connected wallet as a name and a holder badge. | In code. Untested on real hardware (milestone 1). |
| Solana dApp Store | Distribution. | Not yet submitted (milestone 1). |

Native UI throughout: React Native and Expo, from the Solana Mobile Expo template. No webview wrapper.

---

## 7. Milestones, dates and budget

Dates count from the grant start (week 1). Each milestone is paid when its deliverables are public and checkable.

### Milestone 1: dApp Store release and real Seeker testing. Weeks 1-4. $3,500

Deliverables:

1. Test on a physical Seeker (I need to buy or borrow one; part of the budget): connect, MWA identity verification, Seed Vault signing, `.skr` and Genesis Token badge, background alarm under real battery rules. Write the results in the repo as `DEVICE_TESTS.md`, including what failed.
2. Send one real mainnet close or reduce transaction from the Seeker on a small position I open myself, and publish the transaction signature.
3. Fix what the device tests find. Remove `expo-dev-client` from the release build.
4. Submit to the Solana dApp Store: store listing, icon, screenshots from the real device, release signed with the same key as the Digital Asset Links file. Publish the submission and review status.
5. Tidy the known rough edges from my own review: clear "alarm on" state, short risk wording, crowd rows sorted by price and labelled "snapshot".

Done when: the dApp Store submission is made (or the app is live if review has finished), `DEVICE_TESTS.md` is public, and a real mainnet close signature is linked.

### Milestone 2: more venues and faster alerts. Weeks 5-10. $3,500

Deliverables:

1. Add Drift and Pacifica positions next to Jupiter Perps (public APIs and on-chain accounts; I check each venue's close or reduce path and say which venues support one-tap close and which are alert-only).
2. A small push server (Firebase Cloud Messaging, free tier) that checks watched addresses every minute and sends a push when a threshold is crossed, so alerts no longer depend on Android's 15-minute background floor. The user opts in by signing in with the wallet (the existing "Arm alarm"). The server stores only the address, the threshold and a push token, and deletes them when the user turns the alarm off. Privacy rules are in the repo.
3. Measure and publish alert latency: time from price crossing a threshold to the notification on the device, over at least 50 test alerts, in the repo.
4. Keep the 15-minute local check as a fallback when the push server is unreachable.

Done when: Drift and Pacifica positions show in the app, push alerts work on a Seeker, the latency numbers are published, and the push server is open source.

### Milestone 3: open-source alert SDK for other Seeker apps. Weeks 11-16. $3,000

Deliverables:

1. Extract the reusable parts into an MIT library on npm: wallet-signed arming (SIWS plus backend verification), threshold rules, background check scheduling with the push fallback, and notification actions that open a wallet signing flow through MWA.
2. Documentation and two small example apps in the repo (one is Liq Alarm itself, rebuilt on the SDK; the other is a minimal "price crosses X" alert app).
3. A self-hosting guide for the push server and the backend, so another team can run its own.
4. Open an issue or pull request with at least five open-source Seeker or Solana mobile projects offering the SDK. I will report how many replied. I make no adoption promise.

Done when: the SDK is on npm, the examples run from a clean clone, Liq Alarm uses the SDK, and the guide is published.

### Budget

| Milestone | Amount |
|---|---|
| 1. dApp Store release, real Seeker testing | $3,500 |
| 2. More venues, faster alerts (push server) | $3,500 |
| 3. Open-source alert SDK | $3,000 |
| **Total** | **$10,000** |

Use of funds, approximate (these are estimates, not quotes):

| Use | Amount |
|---|---|
| My build, test and review time, about 16 weeks part time | $7,300 |
| Seeker device for testing (price to confirm) | $500 |
| CoinGecko API plan for the backend, 12 months | $1,200 |
| Hosting, push service, RPC plan, domain, dApp Store publisher costs | $500 |
| Real-money mainnet tests (small positions I open myself) | $500 |
| **Total** | **$10,000** |

AI coding agents do much of the first-pass work, so the money pays for design, testing and review, not a team.

---

## 8. Open source

Everything is MIT: the app, the backend, the push server, the SDK and the docs. No token. No paywall. Anyone can fork the repos and run their own backend. This is a commitment for the full grant and after it.

---

## 9. Risks and how I handle them

| Risk | Handling |
|---|---|
| Background alerts are slow on Android | Milestone 2 adds a push server. The app says plainly that the local check runs about every 15 minutes. |
| Seeker device behaves differently from the emulator | Milestone 1 is built around real-device tests, and failures are published. |
| Estimates read as financial advice | The app shows real past moves and states that it is not advice. A warning is not a guarantee. |
| An alert fails or arrives late and someone is liquidated | The app and README say it is a helper and not a guarantee, and the latency numbers are public. |
| Jupiter or other venue APIs change | Close paths go through each venue's own API. Where a venue has no public close path, the app is alert-only for it and says so. |
| Public backend holds a paid CoinGecko key | Rate limits on the proxy, key stays server side, nothing in the APK. |
| Solo maintainer | MIT, documented, forkable. |
| dApp Store review takes longer than planned | Milestone 1 is done on submission. I report the review status. |

---

## 10. Payout

I am based in Georgia. Is payout in USDC to a Solana wallet possible? If not, please tell me what the payment method and the paperwork (KYC, contract) would be for an individual in Georgia.

---

## 11. Acknowledgements

- The project is and will remain open source (MIT).
- I will ship a production release on the Solana dApp Store as part of milestone 1.
- No metrics or users are claimed beyond what is stated above.
