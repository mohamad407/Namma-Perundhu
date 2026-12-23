# நம்ம பேருந்து · Namma Perundhu

Installable PWA for Vellore bus timings. Pilot corridor: **Katpadi ↔ Bagayam**.
Built for elderly Tamil speakers on low-cost Android phones and weak networks.
Goal: find the right bus in under 30 seconds without typing.

> **No timetable is bundled.** The app shows only what an admin has entered in Admin → Data.

## Features

- Tamil (default), English and Hindi, switchable on the home screen.
- **Enter your journey:** choose where you board, then where you want to go (only stops reachable on the same route). Shows buses with boarding and arrival times. No login needed.
- "Bus is here" one-tap report. Works offline; the tap time is sent when the phone reconnects.
- Admin "Update timings" uses the median of recent valid reports. Labelled as an estimate, never live tracking.
- Vazhikaatti guide: buttons, text or voice, one question at a time, read-aloud, uses only app data, admits when unsure.
- Optional photo upload, compressed under 200 KB, hidden until an admin approves it.
- Admin: routes, stops, timings (JSON editor with validation), report review, user blocking, photo approval, Excel export by date range.

## Stack

React 18 · TypeScript (strict) · Vite · Tailwind · vite-plugin-pwa · react-i18next · Firebase (Auth, Firestore with offline persistence, Hosting, App Check, optional AI Logic) · Cloudinary (unsigned preset) · SheetJS · Vitest · Playwright · Firebase Emulator Suite · k6.

## Folder structure

```
src/
  App.tsx, main.tsx, index.css
  app/            auth, data, nav providers
  components/     ui primitives, DataGate (loading/error/offline), useOnline
  features/
    timings/      home, stop, destination, bus detail screens
    report/       "Bus is here" button and cooldown
    guide/        Vazhikaatti (lazy)
    photos/       upload screen and approved photo strip (upload lazy)
    admin/        admin console (lazy)
  i18n/           setup and locales (ta, en, hi)
  lib/            firebase, data loader, derive (pure), median, time (IST), reports, photos, latest, guide, ai, speech, export, excel
  schema/         zod schemas shared by app and admin
firestore/        firestore.rules, firestore.indexes.json
scripts/          bootstrap-admin.mjs
tests/unit/       Vitest unit tests (pure logic)
tests/rules/      Firestore rules tests (emulator)
tests/e2e/        Playwright smoke test
tests/load/       k6 load test
```

## Data model

| Collection | Read | Write | Notes |
|---|---|---|---|
| `routes/{id}` | public | admin | includes `stopIds` and an embedded stop list (one read per route) |
| `stops/{id}` | admin | admin | source list of stop names |
| `timings/{routeId}` | public | admin | all trips for a route in one document |
| `latest/{routeId}` | public | admin | estimates only; no user identity |
| `reports/{id}` | admin | signed-in, unblocked users (rules-checked) | admin-only read |
| `photos/{id}` | public when approved | signed-in users (pending only) | uploader in `photos/{id}/private/meta` |
| `photos/{id}/private/meta` | admin | the uploader | |
| `users/{uid}` | self, admin | self (lang, lastReportAt only); admin (blocked) | |
| `admins/{uid}` | self | nobody from the client | created by `scripts/bootstrap-admin.mjs` |

Security rules enforce roles, validate every field, limit reports to stops on the route, reject reports older than 30 minutes or in the future, enforce a 10-minute cooldown per user, cap photos at 204,800 bytes from Cloudinary, and deny everything else by default.

## Setup

Prerequisites: Node 20 or later, a Firebase project, a Cloudinary account, and (for emulator tests) Java 11 or later.

```bash
npm install
cp .env.example .env.local      # fill in the values (see below)
npm run dev                     # http://localhost:5173
```

### Firebase console

1. Create a project. Enable **Authentication → Google** sign-in.
2. Enable **Firestore Database** (production mode).
3. Add your hosting domain under Authentication → Settings → Authorized domains.
4. Register a **web app** and copy the config values into `.env.local`.
5. **App Check:** register reCAPTCHA v3, copy the site key into `VITE_APPCHECK_SITE_KEY`, and enforce App Check for Firestore once the app works in debug mode.
6. Optional AI answers: enable **Firebase AI Logic** with the Gemini Developer API, then set `VITE_AI_ENABLED=true`.

### Cloudinary

1. Settings → Upload → **Add upload preset**. Set **Signing mode: Unsigned**, folder `namma-perundhu`, **Allowed formats: jpg, png, webp**, and enable moderation if your plan allows.
2. Put the cloud name and preset name in `.env.local`. Never put an API secret in the frontend.

Note: an unsigned preset cannot enforce a file-size limit on its own. The app compresses to under 200 KB before upload, and the Firestore rule rejects any stored photo over 204,800 bytes. A malicious client could still upload a large file to Cloudinary; the admin approval gate controls what the public sees.

### Local emulators

```bash
npx firebase emulators:start --only firestore,auth
# in .env.local set VITE_USE_EMULATOR=true
# then enter test routes through the admin Data panel
```

Make your own user an admin (after signing in once so the user document exists):

```bash
node scripts/bootstrap-admin.mjs <YOUR_UID> <PROJECT_ID>
```

## Tests

```bash
npm test                 # unit tests (time, median, derive, guide, export, schema, translations)
npm run test:rules       # Firestore rules against the emulator (needs Java)
npm run build            # type-check and production build
npm run e2e              # Playwright smoke tests (after: npm run build && npm run preview)
npm run load             # k6, see tests/load/k6-visit.js header for variables
```

## Deployment

```bash
# 1. Put your real project id in .firebaserc
# 2. Build with production env values in .env.local
npm run build
# 3. Deploy rules, indexes and hosting
npx firebase login
npx firebase deploy --only firestore:rules,firestore:indexes,hosting
```

After the first deploy:
1. Sign in once, then run `scripts/bootstrap-admin.mjs` for your UID.
2. In the admin console → Data, enter the routes (with stops in travel order), the stop list, and the timetable. Validation runs before anything is saved.
3. Run the **Timings → Update timings** action after reports arrive.
4. Check the app on a real low-end Android phone on 3G/4G with the phone's network throttled.

## Performance targets

- Initial JavaScript under 200 KB gzipped (check with `npm run build` output; admin, guide and photo code are lazy chunks).
- Cold visit: about 5 Firestore reads for two routes (within the 10-read budget). Repeat visits served from the offline cache.
- Tap response under 100 ms: "Bus is here" updates its own state before any network call.
