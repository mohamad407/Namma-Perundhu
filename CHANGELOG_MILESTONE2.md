# Milestone 2 change log

Scope: fix bugs, close the Cloudinary upload vulnerability, review and reduce vulnerable dependencies, run the test suites that the sandbox allows, and document everything. No database migration. No Firestore removal. No fake routes, schedules or GPS data. No deployment.

Baseline: `outputs/baseline/namma-perundhu_baseline_2026-12-23.zip` (SHA-256 in `SHA256SUMS.txt`). Every change below can be reverted by restoring files from that snapshot.

## Stage 0: safety baseline
- Snapshot of the working copy, checksummed.
- Stale ZIP archived to `outputs/superseded/namma-perundhu_v1_stale.zip` (not deleted).
- Latest project re-packaged as `outputs/namma-perundhu.zip` (decision D-1).

## Stage 1: application bugs
| Change | Files | Why |
|---|---|---|
| Bus detail for a trip that does not run today shows a proper message; previously it showed "No bus from  to " with empty names (B-01) | `features/timings/screens.tsx`, locales | Broken message |
| A rejected report (e.g. blocked account, rule refusal) shows "could not be accepted" instead of the cooldown message (B-04) | `features/report/ReportButton.tsx`, locales | Misleading message |
| Missing Firebase project configuration now reports "not connected" instead of showing "no data yet" | `app/data.tsx`, `components/DataGate.tsx`, locales | Misconfiguration was silent (found by E2E) |
| Removed `destinations()` (unused) and the unused `empty` translation key | `lib/derive.ts`, `tests/unit/derive.test.ts`, locales | Dead code |

## Stage 2: export library
| Change | Files | Why |
|---|---|---|
| Replaced `xlsx` (no fixed npm release; high advisories) with `write-excel-file` 4.1.23 (write-only; zero advisories in its tree) | `lib/excel.ts`, `features/admin/AdminScreen.tsx`, `package.json` | Vulnerable dependency |
| Export failures are shown as an error message (previously unhandled) | `AdminScreen.tsx` | Error handling |
| Header bold and frozen, filter on the table, column widths, text-only cells (formula-injection safe) | `lib/excel.ts` | Professional export; security |
| Loaded on demand, so normal page loads don't pay for it | `lib/excel.ts` | Bundle size |
| ExcelJS was tried first and rejected: its tree had a high advisory (unzipper) with no 4.x fix | — | Recorded for transparency |

## Stage 3: Cloudinary upload vulnerability
| Change | Files | Why |
|---|---|---|
| New signing server (`server/`): verifies the Firebase ID token with `verifyIdToken(token, checkRevoked)`, refuses blocked accounts, signs an upload with the Cloudinary secret, returns the signature (never the secret) | `server/src/*`, `server/tests/*` | Public unsigned preset removed |
| Uploads are restricted to a fixed folder and allowed formats (`jpg,png,webp`), with a 10-minute per-user limit | `server/src/app.ts` | Abuse control |
| Client requests a signature with the user's ID token; no unsigned fallback exists | `lib/photos.ts`, `vite-env.d.ts`, `.env.example` | Client change |
| Photo upload is **disabled** until `VITE_API_BASE_URL` points to a deployed server | `lib/photos.ts` | Deliberate; see "Required actions" |

## Stage 4: dependencies
| Package | Before | After | Result |
|---|---|---|---|
| xlsx | 0.18.5 (high, no fix) | removed | — |
| write-excel-file | — | 4.1.23 | zero advisories |
| firebase-admin (server, new) | — | 14.7.0 | zero production advisories |
| exceljs | — | tried, removed | high advisory (see Stage 2) |

Deferred, with the reason (each needs CI verification first):
| Package | Advisory | Why deferred |
|---|---|---|
| firebase 11.10 → 13.x | high (Firestore client chain; the vulnerable `grpc-js` code is not in the browser bundle) | Major upgrade. Must run the 31 rules tests in CI before and after. |
| zod 3.25 → 4.x | high (memory exhaustion on very large collections) | Major upgrade touches every schema. Input is admin-entered and capped by `.max()` limits. |
| i18next 23 → 27 | moderate (DoS via deepExtend on attacker-controlled keys) | Major upgrade. Our resources are static JSON, so exposure is low. |
| vite 5 → 8, vitest 2 → 5, firebase-tools 13 → 16 | critical (dev-only) | Dev and CI tooling only; not shipped to users. Major upgrades; planned after CI is green. |

## Stage 5: test runs
| Suite | Result | Notes |
|---|---|---|
| Type-check (root) | PASS | |
| Unit (root, Vitest) | PASS, 39 of 39 | Adds 5 export tests (real xlsx XML read-back) and 1 for the formula-injection rule |
| Production build | PASS | Entry chunk 197.34 kB gzipped (under 200 kB) |
| E2E (Playwright, Pixel 5 profile, Chromium 158) | PASS, 10 of 10 | Chromium supplied via `CHROMIUM_PATH` (sandbox) |
| Server type-check and tests (Vitest, supertest) | PASS, 13 of 13 | Covers missing / malformed / invalid token, blocked account, 500 without leaking detail, signature algorithm, secret not returned, rate limit, CORS allow-list, oversized body |
| Firestore rules (31 cases) | **NOT RUN HERE** | Emulator download is blocked in this sandbox. CI job `rules` is written; it has not executed yet. |
| k6 load test | NOT RUN | No staging endpoint |
| Real Firebase ID-token verification | NOT RUN | Server tests use a stub verifier; no Firebase project is available |

## Stage 6: regression check (existing features)
| Feature | How verified | Status |
|---|---|---|
| From/To journey search | Unit tests (6 cases on the journey logic); UI needs real route data | Logic verified; UI with real data pending |
| Vazhikaatti matching and buttons | Unit tests (matching); E2E shows the guide and its not-connected state | Matching verified; answers with real data pending |
| Multilingual UI (ta default, en, hi) | E2E: English and Hindi switch on a real build; choice persists after reload; key parity unit-tested | Verified |
| Text size option | E2E | Verified |
| Admin functions (reports, photos, timings, data editor) | Admin is hidden from visitors (E2E). Functions need signed-in admin and data | Pending real data (checklist) |
| Reporting "Bus is here" | Rules tests written (CI); cooldown and rejection message in code | Pending CI and real data |
| Excel export (reports) | Unit tests on the generated workbook | Browser download pending real data |

## Required actions (outside the code)
1. **Cloudinary console:** disable or delete the existing unsigned upload preset. Its name has been public in earlier builds, so treat it as exposed.
2. **Deploy the signing server** only after approval (D-6). Set `VITE_API_BASE_URL` and `ALLOWED_ORIGINS` in the frontend and server.
3. **Run CI** (`.github/workflows/ci.yml`), especially the `rules` job, and send the results.
4. **Firebase Authentication:** verify on a real project that ID tokens reach the server correctly.

## Rollback
- Restore any file from the baseline snapshot. The baseline zip is checksummed.
- The signing server is a separate folder: removing `server/` and reverting `lib/photos.ts` restores the previous client (which will need the old preset back in Cloudinary, which you control).
