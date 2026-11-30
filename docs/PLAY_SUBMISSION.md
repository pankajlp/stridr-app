# Stridr — Play Store submission pack

Fill-in-the-blanks for the Play Console forms, written to match what the app
actually does (accurate declarations = fewer review rejections). Steps 1–2
(in-app background-location disclosure + privacy policy) are already done in the
repo. This covers Steps 3–6.

---

## Step 3 — Data safety form

For each type: **Collected = Yes**, **Shared = No** (Stridr never transfers data
to third parties; showing content to other Stridr users you follow is not
"sharing" in Google's sense), **Encrypted in transit = Yes** (HTTPS/TLS),
**Users can request deletion = Yes**.

| Data type | Collected | Optional? | Purpose |
|---|---|---|---|
| **Location → Precise location** | Yes | Optional (only while recording) | App functionality |
| **Personal info → Email address** | Yes | Optional (only if you sign in) | Account management, App functionality |
| **Personal info → Name** (display name) | Yes | Optional | App functionality |
| **Photos and videos → Photos** | Yes | Optional | App functionality |
| **App activity → Other user-generated content** (comments, kudos, clubs) | Yes | Optional (signed-in) | App functionality |

Declare **No** for: financial info, health/fitness data sold or shared, contacts,
messages, browsing history, device/advertising IDs, crash logs, and analytics —
Stridr ships **no ads and no third-party analytics/tracking SDKs**.

Answer the top-level questions:
- *Does your app collect or share any of the required user data types?* → **Yes**
- *Is all collected data encrypted in transit?* → **Yes**
- *Do you provide a way for users to request that their data be deleted?* → **Yes**
  (in-app activity deletion + email request per the privacy policy).

---

## Step 4 — Background location declaration (App content → Sensitive app permissions)

This is the **#1 rejection cause**; complete it carefully.

**Which feature uses background location?**
> Recording a run/ride/walk/hike. Stridr uses location in the background to
> continuously log the user's GPS route while an activity is being recorded, so
> tracking keeps working when the screen is off or the app is backgrounded during
> exercise. Background location is only accessed during an active recording the
> user started, and never otherwise.

**Prominent in-app disclosure:** Yes — shown before the permission request
(implemented on the Record screen). It states location is collected "even when the
app is closed or not in use," names the purpose (record your route), requires an
affirmative "Continue", and offers a "Record with app open only" opt-out.

**Video demo (required):** record a ~30–60s screen capture showing: open app →
tap START → the disclosure dialog → the OS "Allow all the time" grant → a route
being recorded. Upload it to an unlisted YouTube link and paste it in the form.
(You can capture it from the emulator/device with `adb shell screenrecord`.)

---

## Step 5 — Store listing copy

**App name (≤30):** `Stridr`

**Short description (≤80):**
`Free GPS tracker for runs, rides, walks & hikes — live map, routes & stats.`

**Full description (≤4000):**
```
Stridr is a free, privacy-friendly GPS tracker for runners, cyclists, walkers and
hikers. Record your route on a live map, see your distance, pace, time and
elevation in real time, and build a history of every activity — no account
required.

WHAT YOU GET FOR FREE
• Live GPS tracking on an OpenStreetMap map that follows you
• Real-time distance, pace, time and elevation
• Run, Ride, Walk and Hike modes
• Background recording that keeps going with your screen off
• A feed of your activities with route thumbnails and lifetime stats
• Attach photos to your activities
• Works fully offline — your data stays on your device

GO FURTHER WHEN YOU SIGN IN (optional, free)
• Back up and sync your activities across devices
• Follow other athletes, give kudos and comment
• Segments and leaderboards, challenges and clubs

PRIVATE BY DESIGN
No ads. No third-party trackers. We never sell your data. Location is only used
while you're recording, and everything works on-device unless you choose to sync.

Stridr uses maps from OpenStreetMap, so there are no map subscriptions or hidden
costs. Download it and start your first activity in seconds.
```

**Release notes / "What's new":**
`First release: GPS tracking with live maps, activity history, photos, optional cloud sync, social feed, segments, challenges and clubs.`

**Graphics to prepare:**
- App icon **512×512** PNG (you already have `assets/icon.png` — export at 512).
- Feature graphic **1024×500** PNG (a route-on-map banner with the Stridr wordmark).
- **2–8 phone screenshots** — use Record (live map), Feed, Activity detail with
  photos, Explore/Segments, and the Save screen. Capture with
  `adb exec-out screencap -p > shot.png`.

**Category:** Health & Fitness. **Tags:** running, cycling, GPS, fitness.
**Contact email + Privacy policy URL** are required — host `docs/privacy-policy.html`
(e.g. GitHub Pages) and paste that URL.

---

## Step 6 — Submission checklist

1. [ ] Create Play Console account ($25, one-time) and verify identity.
2. [ ] Host `docs/privacy-policy.html` and note the URL. Replace the
       `REPLACE_WITH_YOUR_CONTACT_EMAIL` placeholder in it first.
3. [ ] Create the app (Stridr, English, Free, not for children).
4. [ ] Store listing — paste Step 5 copy; upload icon, feature graphic, screenshots.
5. [ ] Data safety — enter Step 3.
6. [ ] App content — background-location declaration (Step 4) + video; content
       rating questionnaire; target audience (13+); ads = No; news app = No;
       government app = No.
7. [ ] Upload the AAB to **Internal testing**; install on a device and verify
       record → save → sync → photos + the background-location grant flow.
8. [ ] (New personal accounts) run the required **closed test (~12 testers, 14
       days)** before applying for production access.
9. [ ] Promote to **Production** and roll out.

> Build/upload the AAB via EAS: `eas build -p android --profile production` then
> `eas submit -p android --latest`. See `LAUNCH_AND_MONETIZATION.md`.
