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
