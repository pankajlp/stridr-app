# Stridr — Play Store launch & monetization

Practical, current-as-of-Aug-2026 plan for shipping Stridr to Google Play and
making money from it while staying clearly cheaper than Strava.

---

## Part 1 — Packaging & compression (done in this repo)

Release build optimizations are now enabled:

| Optimization | Where | Effect |
|---|---|---|
| **R8 code shrink + obfuscate** | `android.enableMinifyInReleaseBuilds=true` | Removes unused Java/Kotlin, shrinks + renames |
| **Resource shrinking** | `android.enableShrinkResourcesInReleaseBuilds=true` | Drops unreferenced resources |
| **Hermes bytecode** | `hermesEnabled=true` | JS ships as compiled bytecode, not text |
| **PNG crunching** | `android.enablePngCrunchInReleaseBuilds=true` | Lossless image recompression |
| **Per-device delivery** | build an **AAB**, not a universal APK | Play ships only the ABI/resources each device needs |

### Built artifacts (2026-08-17, arm64-v8a, R8 + resource shrink)

| Artifact | Size | Use |
|---|---|---|
| `app-release.aab` | **29.3 MB** (universal; Play splits to ~15–18 MB/device) | Upload to Play Store |
| `app-release.apk` | **34.6 MB** | Direct install / sideload |

Both are signed with the upload key `CN=Stridr` (verified via `apksigner`).
Upload-key SHA-256: `4f9d102945f72fd0cfde1a50317d68fd3c59c8becd91d8ceed323a489c8915ba`.

> ✅ **Release build smoke-tested (2026-08-17).** The EAS production AAB was
> verified: all 4 ABIs present (armeabi-v7a, arm64-v8a, x86, x86_64), signed with
> the `CN=Stridr` upload key (`jar verified`). Its x86_64 split was extracted via
> bundletool and run on the emulator — the R8-minified build launches and renders
> the Record screen (map, icons, theme) cleanly, so minification didn't strip
> anything needed. Still worth a full record → save → sync → photos pass on a real
> device once, but the R8 risk is cleared.

**Signing** is wired to `android/keystore.properties` (gitignored) using the
`stridr-upload.keystore` upload key. Both files are excluded from git.
⚠️ **Back up `stridr-upload.keystore` + `keystore.properties`.** You can change
the password / regenerate the key any time *before* your first Play upload;
after that the upload key must stay stable (Google Play App Signing re-signs the
actual app key for you, so a lost upload key can be reset via Play support, but
don't rely on that).

### Build commands

```bash
cd android
# AAB for the Play Store (what you upload):
JAVA_HOME="/c/Program Files/Android/Android Studio/jbr" ./gradlew :app:bundleRelease -x lint
# Output: android/app/build/outputs/bundle/release/app-release.aab

# Standalone APK for direct install / sideloading:
JAVA_HOME="/c/Program Files/Android/Android Studio/jbr" ./gradlew :app:assembleRelease -x lint
# Output: android/app/build/outputs/apk/release/app-release.apk
```

> This machine builds **arm64-v8a** only (covers ~all phones from the last ~7
> years). For maximum device coverage add `armeabi-v7a` (older 32-bit) — but that
> ABI isn't compiled locally yet and is memory-heavy on 8 GB. The clean fix is a
> cloud build (below), which produces a full multi-ABI AAB without touching your RAM.

### Recommended: EAS Build (cloud) — full multi-ABI coverage, already configured

Building a signed, multi-ABI AAB locally on an 8 GB Windows box is slow and
OOM-prone. Expo's cloud builder does it for free (limited monthly builds) and,
because it regenerates the native project via `prebuild`, it emits **all four
ABIs** (armeabi-v7a, arm64-v8a, x86, x86_64) automatically — true full-device
coverage without touching your RAM.

**What's already set up in this repo** (no need to run `eas build:configure`):
- `eas.json` — `development` / `preview` / `production` profiles.
  Production builds an **AAB** and auto-increments the versionCode.
- `expo-build-properties` plugin in `app.json` — carries the release
  optimizations (R8 minify, resource shrink, PNG crunch) **through EAS's
  prebuild**, since EAS regenerates `android/` and would otherwise reset the
  local gradle.properties tweaks.
- `credentials.json` (gitignored) — points EAS at the **same** upload keystore
  the local build uses (`credentialsSource: "local"`), so cloud and local builds
  share one app identity. eas-cli reads it off disk and uploads the key
  securely; it is never committed.
- `eas-cli` is installed globally (v22).

**Run it (these steps need YOUR Expo login — I can't sign in for you):**

```bash
eas login                 # or create a free account at expo.dev first
eas init                  # links the project, writes extra.eas.projectId to app.json
eas build --platform android --profile production   # cloud-builds the signed AAB
eas submit --platform android --latest              # uploads it to Play (after Console setup)
```

> EAS uploads your project through git and respects `.gitignore` (so `android/`
> is excluded and prebuilt fresh in the cloud). Commit your source first for a
> clean, reproducible build: `git add -A && git commit -m "Stridr release"`.
>
> For a quick installable test build instead of an AAB:
> `eas build -p android --profile preview` (produces an APK).

---

## Part 2 — Uploading to Google Play

1. **Create a Play Console account** — one-time **$25** registration at
   [play.google.com/console](https://play.google.com/console). *(You must do
   this yourself — it needs your identity + payment; I can't create accounts.)*
   New personal accounts require ID verification and, for personal (non-org)
   accounts created recently, a **closed test with ~12 testers for 14 days**
   before you can apply for production access. Plan for that lead time.
2. **Create the app** in the console (name "Stridr", default language, Free).
3. **Complete the required declarations** (all in the console UI):
   - Privacy policy URL (host a simple page — GitHub Pages works).
   - Data safety form — declare: location (fitness/precise), account/email,
     photos. Say whether data is shared (Stridr: not sold; synced to your own
     Supabase). Location is *core function*, background location needs a short
     justification + an in-app disclosure screenshot.
   - Content rating questionnaire, target audience (not for children),
     ads declaration (none unless you add them), government-app = no.
4. **Store listing** — title, short + full description, app icon (512×512),
   feature graphic (1024×500), 2–8 phone screenshots (you already have the
   Record/Feed/Explore/Save screens — use those).
5. **App content → background location** — because Stridr uses
   `ACCESS_BACKGROUND_LOCATION`, you must submit the *prominent disclosure* and a
   short video/description of why (recording routes with the screen off). This is
   the single most common review rejection — get it right.
6. **Upload the AAB** to a testing track first (Internal testing is instant),
   verify install/run on a real device, then promote to Closed → Production.
7. **Roll out.** Reviews typically take hours-to-days for a first submission.

---

## Part 3 — Monetization (cheaper than Strava, by design)

### The economics are in your favor
- Maps are **OpenStreetMap** (no Google/Mapbox billing), compute is **on-device**,
  backend is **Supabase** (generous free tier). Your marginal cost per user is
  tiny, so you can undercut Strava aggressively and still profit.
- **Google Play's cut dropped in 2026:** ~**10% service fee + 5% billing fee ≈ 15%**
  on your first **$1M/year** (10% only if you use alternative billing / external
  web links, where the 5% billing fee is waived). You keep ~85%.

### Strava's prices (the number to beat)
- Individual **$11.99/mo** or **$79.99/yr**; Family **$139.99/yr**; Student **$39.99/yr**.

### Recommended model — generous freemium + cheap subscription + lifetime option

**Free forever (your wedge vs Strava, which paywalled the basics):**
GPS tracking, live map, full history, lifetime stats, saving activities,
basic feed + kudos, photos, offline use. Keeping core tracking free is the
headline "we're not Strava" differentiator.

**Stridr Premium — target ~⅓ of Strava:**

| Plan | Price | vs Strava |
|---|---|---|
| Monthly | **$3.99/mo** | 67% cheaper than $11.99 |
| Annual | **$24.99/yr** (~$2.08/mo) | 69% cheaper than $79.99 |
| **Lifetime** (one-time) | **$49.99** | Strava offers *no* lifetime — pure differentiator |
| Family (up to 5) | **$49.99/yr** | 64% cheaper than $139.99 |
| Student | **$14.99/yr** | cheaper than $39.99 |

**Premium unlocks** (the depth, not the basics):
- Full **segment leaderboards** (free sees top-3 + your rank; premium sees all).
- **Advanced analytics** — per-km/mi splits, pace/HR zones (when BLE lands),
  training load, month/year trends.
- **Cloud photo storage** + cross-device photo sync (see roadmap).
- **Create** challenges & private clubs (joining stays free).
- **Data export** (GPX/TCX) and route planning.
- No-limit history retention if you ever cap the free tier's cloud sync.

### How to implement billing
- Subscriptions/one-time purchases **must** use Google Play Billing (you can't
  take card payments in-app for digital goods).
- Use **RevenueCat** (free under ~$2.5k/mo revenue) over raw Play Billing — it
  wraps Play + App Store so the same paywall works when you ship iOS, handles
  receipts, entitlements, trials, and analytics. React Native SDK:
  `react-native-purchases`.
- Add a 7-day free trial on the annual plan to lift conversion.
- Gate features off a single `isPremium` entitlement check (RevenueCat gives you
  this); keep the gate in one place so the free/premium split is easy to tune.

### Secondary / optional levers (use sparingly)
- **One-time lifetime unlock** — already above; converts subscription-averse users.
- **"Support the dev" tip / cosmetic** IAPs.
- **Ads on the free tier (AdMob)** — *not recommended* early; it cheapens a
  premium-feeling app and OSM/on-device costs are already low. If ever used,
  keep it to a single unobtrusive placement and let Premium remove it.
- **B2B later** — club/coach seats, branded challenges.

### Suggested rollout
1. Launch free-only to build a user base + reviews (removes purchase-flow risk
   from first review).
2. Ship Premium via RevenueCat in a fast-follow update once you have installs.
3. Start with annual + lifetime (best margin, no churn), add monthly after.

---

## Sources
- Strava pricing 2026 — motera.app / thepricer.org (see chat).
- Google Play 2026 billing changes — Android Developers Blog, Play Console Help.
