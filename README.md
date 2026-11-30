# Stridr — a Strava-style activity tracker

Cross-platform (iOS + Android) run/ride/walk/hike tracker built with Expo + React Native.
- **Phase 1 (done):** fully on-device GPS tracking, live map, activity history, and lifetime stats — no server, no API keys, no cost.
- **Phase 2 (done):** optional accounts + two-way cloud sync via Supabase. The app still works fully offline as a guest; signing in backs up and syncs your activities across devices.
- **Background tracking (done):** recording continues when the app is backgrounded or the screen is locked, via an Android foreground-service location task. Requires a native build (see below) — in Expo Go it degrades to foreground-only.
- **Phase 3a — Social (done):** public profiles, following other athletes, a social feed (your activities + those of people you follow), and kudos (likes). Requires the Phase 3 schema (below).
- **Phase 3b — Segments, comments & sharing (done):** turn a route into a named **segment**; activities that cover it are timed and ranked on a **leaderboard** (on-device matching). Plus Facebook-style **comments** on activities and native **share**. Requires the Phase 3b schema (below).
- **Phase 3c — Challenges & clubs (done):** time-bound **challenges** (join a goal like "Run 50 km this month"; your activities in the window auto-count toward a progress bar + participant leaderboard) and **clubs** (create/join groups of athletes). Lives in a new **Explore** tab (Segments · Challenges · Clubs). Requires the Phase 3c schema (below).
- **Phase 4 — Activity photos (done):** attach photos from your library while saving an activity; they show in a gallery on the activity detail and as a count badge on feed cards. Requires the Phase 4 schema (below).

## What works today

- **Record** — live OpenStreetMap map that follows you, real-time distance / pace / time / elevation, sport picker (Run / Ride / Walk / Hike), start · pause · resume · finish.
- **Save** — route preview with start/end markers, editable title, saved to on-device SQLite.
- **Feed** — Strava-style cards with a lightweight SVG route thumbnail and key stats.
- **Activity detail** — full route map, moving vs. elapsed time, pace/speed, elevation, delete.
- **Profile** — lifetime totals, account state, and a manual **Sync now** control.
- **Accounts & cloud sync** — email/password auth; activities sync both ways with last-write-wins and soft-delete tombstones, so deletes and edits propagate. Guest activities are adopted into your account on first sign-in.
- Light + dark theme, offline-first storage.

Maps use **Leaflet + OpenStreetMap in a WebView**, so there are no Google/Mapbox keys or billing to set up.

## Run it

Prerequisites: Node 18+, and either the Expo Go app on a phone or an Android emulator / iOS simulator.

```bash
npm install
npx expo start
```

Then press `a` (Android emulator) or `i` (iOS simulator, macOS only), or scan the QR code with **Expo Go** on a physical phone. Physical phones give real GPS; on an emulator, set a mock location (Android: `adb emu geo fix <lng> <lat>`, or the emulator's Extended controls → Location).

> iOS: the app builds for iPhone from the same code. Building the iOS binary needs a Mac or Expo's cloud build service (EAS Build) — the Windows dev machine can still drive everything else.

## Set up cloud sync (Phase 2)

Cloud sync is **optional** — the app works fully offline without it. To enable syncing across devices:

1. Create a free project at [supabase.com](https://supabase.com) (New project → pick a name and a region).
2. In the dashboard, open **SQL Editor**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**. This creates the `activities` table with row-level security (each user only sees their own data).
3. Open **Project Settings → API** and copy the **Project URL** and the **anon / public** key.
4. In the project root, copy `.env.example` to `.env` and paste your values:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://your-ref.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
   ```
5. *(Optional, for easy testing)* In **Authentication → Providers → Email**, turn **off** “Confirm email” so you can sign in immediately without clicking a confirmation link.
6. **Restart** the dev server (`npx expo start`) — env vars are inlined at bundle time.

Now the Profile tab shows **Sign in / Sign up**. Create an account, and your existing local activities are pushed to the cloud; sign in on another device to pull them down.

The anon key is a public client key — it's safe to ship. Actual data protection comes from the row-level-security policies in the schema, not from hiding the key.

## Set up the social layer (Phase 3a)

After cloud sync is working, enable the social features:

1. In the Supabase **SQL Editor**, run [`supabase/schema_phase3.sql`](supabase/schema_phase3.sql). It adds `profiles`, `follows`, and `kudos` tables (all with row-level security) and widens the activity read policy so you can see activities of athletes you follow.
2. Sign in — your profile is created automatically (name defaults from your email; edit it on the **You** tab). Your synced activities now appear in the **Feed** with kudos.
3. **To try following + a populated feed**, you need a second athlete. Create one in **Dashboard → Authentication → Users → Add user** (tick "Auto Confirm"), then run [`supabase/seed_demo.sql`](supabase/seed_demo.sql) (edit the email at the top to match). It gives that athlete a profile and two demo activities. Now open **Feed → Find athletes → Follow** them, and their activities show up in your feed.

### Segments, comments & sharing (Phase 3b)

Run [`supabase/schema_phase3b.sql`](supabase/schema_phase3b.sql) in the SQL Editor (adds `comments`, `segments`, `segment_efforts` + RLS). Then:

- **Comments** — open any of your activities and scroll to the comment box.
- **Share** — the Share button on a feed card or activity opens the OS share sheet.
- **Segments** — open an activity → **Segment** → name it → *Create segment*. The app matches it against your activities, records your time, and shows the **leaderboard**. As more athletes (or the demo athlete) cover the same route, they're ranked against you. Browse all segments on the new **Segments** tab.

> Segment matching runs on-device (`src/utils/segmentMatch.ts`): an activity covers a segment if its GPS track passes within ~30 m of the segment's start and end, in order; the time between those fixes is your effort.

### Challenges & clubs (Phase 3c)

Run [`supabase/schema_phase3c.sql`](supabase/schema_phase3c.sql) (adds `challenges`, `challenge_participants`, `clubs`, `club_members` + RLS). Then, on the **Explore** tab:

- **Challenges** — tap **+**, set a metric (distance / elevation / time), goal, sport and duration. Join it; activities you log *inside the window* count toward your progress bar, and participants are ranked on the challenge's standings. (Progress is denormalized per athlete and recomputed on-device when you save an activity, so leaderboards don't need to read everyone's activities.)
- **Clubs** — tap **+** to create a club; others join from the list. The detail page lists members.

> Challenges are forward-looking: a challenge that starts today counts activities from today onward, so a brand-new challenge shows 0 until you log a run in its window.

### Activity photos (Phase 4)

Run [`supabase/schema_phase4.sql`](supabase/schema_phase4.sql) (adds a `photos` column to `activities`). Then, on the **Save activity** sheet after finishing a workout, tap **Add photos** to attach images from your library (up to 8). They appear in a gallery on the activity detail and as a camera-count badge on feed cards.

> Photos are stored as on-device image URIs and sync as metadata, so they render on the device that took them. Cross-device photo display (uploading the image bytes to Supabase Storage) is a future step; the URIs won't resolve on another device yet.

## Background tracking & native builds

Background GPS (recording with the screen locked) needs native modules Expo Go
doesn't include, so it runs in a **native dev build** rather than Expo Go:

```bash
npx expo run:android      # generates android/, compiles, installs, runs
```

Then, because this is an Expo Router app, launch it pointed at Metro (the repo
already includes an `index.js` entry shim so a plain debug build resolves the
bundle). How tracking is sourced:

- **Foreground:** a `watchPositionAsync` watch records while the app is active.
- **Background:** an `expo-task-manager` + `expo-location` foreground-service
  task keeps recording when the app is backgrounded. It backs off while the app
  is active, so points are never counted twice. Both write to the same
  `live_points` buffer in SQLite; the UI polls it once a second.

Requirements baked into the native project: the `RECEIVE_BOOT_COMPLETED`
permission (expo-location schedules a persisted job) and the location
foreground-service type — both declared via `app.json`.

> **Low-RAM build note:** on an 8 GB machine the first New-Architecture build can
> OOM. `android/gradle.properties` here is tuned for that — `reactNativeArchitectures=x86_64`
> (emulator only), `org.gradle.parallel=false`, capped workers. For a real-device
> or release build, restore all ABIs. These are local dev tweaks and would be
> reset by `expo prebuild --clean`.

> **Blank screen on the Android emulator?** As the JS bundle grows, the
> emulator's NAT (`10.0.2.2`) can corrupt Metro's multipart bundle stream
> (`okhttp ProtocolException: Expected leading [0-9a-fA-F] … 0xd`). Fix: `adb
> reverse tcp:8081 tcp:8081`, then in the app's dev menu set **Debug server host
> & port** to `localhost:8081` (routes through the direct adb pipe). Reloading
> usually also works — the corruption is intermittent.

## Architecture

```
app/                      # expo-router screens (file-based routing)
  _layout.tsx             #   root stack
  (tabs)/                 #   tab navigator: Feed · Record · You
    index.tsx             #   Record screen (map + tracking + save sheet)
    history.tsx           #   Feed / activity list
    profile.tsx           #   lifetime totals
  activity/[id].tsx       #   activity detail
  sign-in.tsx             #   auth modal (sign in / sign up)
src/
  tracking/useTracker.ts  # GPS lifecycle: perms, foreground watch + FGS task, stats
  tracking/backgroundTask.ts # expo-task-manager background location task
  tracking/session.ts     # durable recording meta (elapsed − paused moving time)
  components/RouteMap.tsx  # Leaflet/OSM map in a WebView
  components/MiniRoute.tsx # SVG route thumbnail for feed cards
  db/database.ts          # expo-sqlite persistence + sync metadata (dirty/deleted/updatedAt)
  auth/AuthContext.tsx    # session state + sync-on-login + profile/display name
  lib/supabase.ts         # Supabase client (null when unconfigured → offline guest)
  lib/social.ts           # profiles, follows, kudos, comments, and the social feed
  lib/segments.ts         # segments, efforts, leaderboards
  lib/challenges.ts       # challenges, progress, standings
  lib/clubs.ts            # clubs, membership
  utils/segmentMatch.ts   # on-device GPS segment matching
  utils/share.ts          # OS share sheet
  sync/sync.ts            # two-way push/pull, last-write-wins
  utils/geo.ts            # haversine, elevation gain, GPS-jitter filtering
  utils/format.ts         # duration / distance / pace formatting
  types.ts, theme.ts      # domain types + design tokens
supabase/schema.sql       # run once in your Supabase project
```

## How sync works

Local SQLite is the source of truth. Each activity carries `updatedAt`, a `deleted` tombstone, and a `dirty` flag. A sync cycle (`src/sync/sync.ts`) **pushes** all dirty rows, then **pulls** everything changed on the server since the last pull; conflicts resolve by newest `updatedAt`. It runs on sign-in, after saving an activity, and from the **Sync now** button — and is a no-op when offline or signed out.

## Roadmap (toward a full clone)

The core Strava feature set is now in. Remaining polish/depth:

- **Richer segments** — sub-range selection when creating, and verifying the path follows the segment between endpoints (not just start/end proximity).
- **Remote activity detail** — open a followed athlete's activity (currently detail reads local SQLite, so only your own open).
- **Club feeds** and challenge invitations.
- **Cloud photos** — upload photo bytes to Supabase Storage so a followed athlete's photos render on your device (today photos are on-device URIs).
- **Polish:** splits per km/mi, unit preferences (mi/km), GPX import/export, HR/cadence via BLE, custom app icon/splash.

## Notes

- Elevation shows 0 on emulators because mock GPS carries no altitude; real devices report it.
- The GPS-jitter filter in `geo.ts` rejects points with poor accuracy or implausible speed, so a teleport between distant fixes won't inflate distance.
