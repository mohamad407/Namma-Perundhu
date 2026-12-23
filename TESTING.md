# Testing

## Automated (run locally with the commands shown)
| Command | What it covers |
|---|---|
| `npm run typecheck` | Strict TypeScript across the app |
| `npm test` | 58 unit tests: time, median, derive, journey, search, community validation, live helpers, guide matching, export workbook, schema, translation parity, timeouts |
| `npm run build` | Production build and bundle output |
| `npm run e2e` | 8 browser tests on a Pixel 5 profile: sign-in gate, languages, text size, not-connected state, no sample data |
| `npm run test:rules` | 44 Firestore security-rules cases against the emulator (needs Java 11+ and internet access on first run) |
| `cd server && npm test` | 13 signing-server tests |
| `npm run load` | k6 load script (needs a staging URL; not run) |

E2E on a machine where Playwright's own browser download is blocked: set `CHROMIUM_PATH` to a Chromium binary.

## Manual verification checklist (needs your real data and a signed-in admin)
Do not use invented data. Use the real corridor once entered.
1. Home → Enter your journey → choose a real boarding stop → choose a reachable destination → results show the real boarding and arrival times.
2. A journey in the wrong direction, or on a day the trip does not run, shows "no bus" and not a bus.
3. Tap a bus → "Bus is here" → it reports once; a second tap within 10 minutes is refused with the cooldown message; a blocked account sees "could not be accepted".
4. Vazhikaatti: type a stop name → the matching stop is offered; type nonsense → buttons are offered, no invented answer.
5. Admin: sign in with the admin account → reports list, remove a report, photo approve/reject, timings update, JSON data editor (invalid JSON refused), Excel export opens in Excel with a bold frozen header and a filter.
6. Photo: with the server deployed, a photo uploads and stays hidden until approved.
7. Test on a real low-end Android phone over slow 4G.
