# Revision 4.1 report (review corrections)

Nothing was deployed. No Firebase rules were published. No live database change was made.
Live `firestore.rules` is unchanged (deny-all). `PROFILE_SYNC_ENABLED` and `FAVORITES_SYNC_ENABLED` are `false`. Phase 2 is not started.

## Changed files
| File | Change |
| --- | --- |
| `firestore.rules.proposed` | Removed `guilds/{id}/announcements`; any such path is now denied. Listing limit marked PROVISIONAL / UNRESOLVED (no number) |
| `tests/rules/rules.test.js` | 3 announcement tests replaced by 3 denial tests; one listing test retitled as provisional. Still exactly 249 test cases |
| `src/components/authModal.js` | Google button is text-only ("Continue with Google"); sign-in handler unchanged |
| `src/utils/icons.js` | Removed the multicolour `googleLogo()` function |
| `README.md` | Applications-only and unresolved listing-limit notes |
| `REVISION-4.1-REPORT.md` | New (this file) |
| `test-output/emulator-run-attempt.txt` | New: real output of the attempted test run |
| `screenshots/*.png` | New: 8 screenshots (home, cards, sign-in, 404; desktop 1440px and mobile 390px) |

No other file changed from revision 4.

## Verification
| Check | Result |
| --- | --- |
| Clean `npm ci` + `npm run build`, Node 24.24.0 | Passed, 0 vulnerabilities |
| Red hex values in `src`, `public`, `index.html`, `dist` | None found |
| Rendered-colour scan (home, cards, sign-in, 404; desktop and mobile) | No red found, including the Google button |
| Test case count | 249 (`grep` of `test(` calls) |
| Emulator tests | **NOT RUN. No pass or fail counts exist.** See below |

## Why the emulator tests did not run
`test-output/emulator-run-attempt.txt` is the real output. The run stops before any test:
- The sandbox has Java 21; firebase-tools 16 requires Java 25 or newer ("firebase-tools no longer supports Java version before 25").
- The Firestore emulator jar download from `storage.googleapis.com` is also refused by this sandbox's network (HTTP 403).

To get real results: run `npm --prefix tests/rules ci` then `npm run test:rules` on a machine with Node 24.12+ and Java 25+, or run the `rules-tests` GitHub workflow. The project uses the isolated `demo-ffhub` project id, so it cannot touch a real Firebase project. The rules have never been compiled; failures on a first run are possible.

## Unresolved (unchanged or sharpened)
- Per-user team/guild listing limit: UNRESOLVED. The rules neither cap nor approve multiple listings.
- Sensitivity value range and integer-ness: UNRESOLVED.
- Allowed values for team and guild fields, application form fields, re-apply policy, backup and restore: UNRESOLVED.

## Emulator path fix (follow-up)
Error from GitHub Actions: `../../firestore.rules.proposed is outside of project directory`.

Cause: `npm test` runs in `tests/rules/`, so firebase-tools uses `tests/rules/firebase.json` (the nearest one; the root `firebase.json` is the production config and is not used). Its rules path pointed two folders up, outside that project directory.

Fix:
- `tests/rules/scripts/sync-rules.mjs` (new): copies `firestore.rules.proposed` to `tests/rules/rules-under-test/` and verifies the SHA-256 matches. Runs automatically as npm's `pretest` hook.
- `tests/rules/firebase.json`: rules path is now `rules-under-test/firestore.rules.proposed` (inside the project directory). Project id stays `demo-ffhub`.
- `tests/rules/rules.test.js`: reads the same copy (one line changed; all 249 test cases untouched).
- `tests/rules/package.json`: added `pretest`.
- `.gitignore`: ignores the generated copy.
- `README.md`: one explanatory paragraph.
- `test-output/emulator-run-attempt-path-fix.txt` (new): real output of the latest attempt.

Not changed: root `firebase.json` and `firestore.rules` (deny-all), Console-only admin management, the 13 permissions.

Result in this sandbox: the sync step runs and the config path is inside the project directory, but the emulator still cannot start here (Java 21 installed, firebase-tools needs 25; emulator download blocked). **0 tests executed; no pass, fail or skipped counts exist.** The fix is therefore not yet confirmed by an emulator run: the GitHub Actions workflow (Java 25) is the first real check.

## Revision 4.3: test instance mismatch fix
GitHub Actions error: `Provided document reference is from a different Firestore instance.` in the test "a roster entry for a still-pending application is denied" (it built the batch with one `dbOf(BOB)` call and the document reference with another).

Fix: that test now creates one `const db = dbOf(BOB)` and uses it for both `writeBatch(db)` and `doc(db, ...)`. Test intent is unchanged. The whole suite was inspected: the three helper functions that use batches (`adminWrite`, `blockWrite`, `decide`) already use a single `db` for the batch and all references, and no transactions exist. No other instance mix was found.

Changed files: `tests/rules/rules.test.js` (that one test), `REVISION-4.1-REPORT.md`, `test-output/emulator-run-attempt-rev4-3.txt` (new). Rules, `firestore.rules`, the sync workflow, `demo-ffhub`, Console-only admin management and the 13 permissions are untouched. Still exactly 249 test cases.

Local execution remains blocked (Java 21, emulator download refused), so no local counts exist. Counts must come from GitHub Actions.
