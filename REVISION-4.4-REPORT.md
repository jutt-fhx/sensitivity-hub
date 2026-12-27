# Revision 4.4: security hardening report

Prepared by Claude, December 2026. Baseline: Revision 4.3 (identical to GitHub `main` when checked). Nothing was deployed, and no Firebase or GitHub setting was changed.

> Later update: the suite is now 361 tests. See `REVISION-4.4-VERIFICATION-REPORT.md`. The counts below describe the corrected checkpoint (343 tests).

## Status

**Not ready for approval.** The official GitHub Actions rules workflow has not run on this revision (I cannot push to the repository).

| Category | Result |
| --- | --- |
| Original 249 tests | All retained. 249/249 passed on 4.3 rules (stand-in). Some were updated for new policy (below) |
| New H1/H2 tests (14) | On 4.3 rules: 13 failed, 1 passed (control). After the fix: 14 passed |
| Correction tests (41) | On uncorrected 4.4 rules: 13 failed, 28 passed. On corrected rules: 41 passed |
| Full corrected suite (343 tests) | 343 passed, 0 failed, in two of two runs (stand-in) |
| Full corrected suite on uncorrected 4.4 rules | 330 passed, 13 failed |
| Earlier full-suite runs | 17 full-suite logs are archived in total, including failures and one cut-off run. See `test-output/rev4-4/INDEX.md` |
| Official Firestore emulator, local | NOT EXECUTED (download blocked) |
| GitHub rules workflow | NOT EXECUTED for 4.4 |
| Proposed rules | Updated |
| Production `firestore.rules` | Unchanged |
| Clean install and build, Node v24.24.0 | Succeeded; website `npm audit` 0 vulnerabilities |
| Deployment | Not performed |

### About the stand-in

`hidane` 0.7.0 is a third-party, Java-free reimplementation of the Firestore emulator, installed outside the project (not a dependency). It reproduced the 4.3 result (249/249), but it is not Google's emulator. It may differ on rules compilation, document-lookup limits (10 per write, 20 per batch) and expression limits. I estimate the new batches stay under those limits, but only the official emulator can confirm it.

### Stalls seen during testing

Earlier full runs had one test fail with a 10-second "client offline" timeout. Cause: the harness opened a new client for almost every call and released none until the end. `afterEach` now terminates them, and later runs had no stall (about 34 s instead of 132 s).

## Final correction

| Report | Finding | Action |
| --- | --- | --- |
| Super Admin self-approval | Confirmed. The first 4.4 rules exempted Super Admins | Exemption removed for card submissions, tournament registrations, team and guild applications and listing moderation (publish, verify, rank, reject, close) |
| Substantive field detection | **No defect.** The `changedKeys()` helper already returns `affectedKeys()`, so added and removed fields were detected | Comment added; tests added for adding and removing all 10 optional substantive fields. All passed before any change |
| Reviewed revision | The five requested cases already behaved correctly, verified or not. One narrow gap: a matching `reviewedRevision` already stored on the document counted as supplied (reachable only through Console-edited data) | The write must now supply `reviewedRevision` |
| Tombstone documentation | Confirmed. The README omitted the required `logId` | README lists all five fields and the matching log entry |

One earlier test changed wording and comment only: a Super Admin still publishes **another** person's listing.

**Consequence:** a Super Admin's own submission, application or listing stays pending until another permitted account decides it. With only one staff account, create a second before expecting those to be approved. A Super Admin with `manageCards` authority can still author cards directly, which is not an approval.

## Changed files

- `firestore.rules.proposed`
- `tests/rules/rules.test.js`
- `README.md`
- `REVISION-4.4-REPORT.md` (new)
- `test-output/rev4-4/` (new evidence)
- `SHA256SUMS.txt` (new)

The workflows, website source, package files and `firestore.rules` are unchanged.

## Rule changes

| Area | Change |
| --- | --- |
| H1 takeover (closed) | Leaders cannot delete listings. Super Admin deletion needs a permanent `listingTombstones` record and audit log. Tombstoned IDs cannot be created again |
| H2 lock-out (closed) | `recruitmentOpen` must be boolean. Moderators can reject or close even if stored content is invalid |
| Membership (decision 2) | New `ended` status, immutable `history/` record per cycle, atomic removal of roster and mirror, reapply only from `ended`. Old accepted applications cannot recreate membership |
| Trust (decision 3) | Substantive fields: name, logo, description, level, rules, requirements, preferredMode, playstyle, language, playingTimes, playerExperience. Editing one clears `verified` and `rank`. Recruiting toggle, closing and resubmitting do not |
| Blocking (decision 4) | Only Super Admins and active admins are unblockable. Unblocking is always allowed |
| Roster privacy | Members can no longer list the roster. Self-read and public-profile reads remain |
| Site settings | Public `get` of `global` only; no listing; fields limited to `maintenanceMode`, `updatedAt`, `updatedBy` |
| Audit logs | Action allowlist; every entry must match a change its actor makes in the same batch. Mandatory for block, unblock, listing moderation and listing deletion |
| Curated content | `title` must be text if present; `registrationOpen` only on tournaments, boolean |
| Card versions | ID `v{n}`, sequential, snapshot equals the stored card |
| Self-approval | Nobody, including a Super Admin, can decide their own submission or application, or moderate their own listing |
| Unseen edits | Publishing or verifying must name the reviewed `updatedAt` |
| Notifications | Every decision needs a fresh notification; a leftover one is overwritten |
| Blocked leaders | Cannot add or remove members. Members can still leave |
| Applications | A Super Admin cannot delete one while its roster entry exists |

## Test changes

94 tests added (343 in total: 53 in the first 4.4 checkpoint and 41 in the correction), all under `Revision 4.4` headings at the end of the file, covering H1, H2, membership, trust, blocking, self-approval, privacy, settings, audit, curated content, versions, duplicates, nested paths and queries.

Existing tests changed, none deleted:

- **Audit log (5):** the two standalone "can create a log" cases and three field checks now accompany a real card write. Standalone entries are now denied.
- **Moderation (6):** publish/reject, reviewer stamp, scoping, verify/rank and team-verify cases use the logged write, so denials still test what they claim.
- **Delete (1):** renamed; leader deletion is now denied.
- **Roster (3):** member listing is now denied (renamed); leaving and removal use the new batch.
- **Versions:** the snapshot factory uses the real card; the six-value, version-number and staff-only cases were adjusted so they do not pass or fail only because of the new ID and equality checks.
- **Harness:** header text, shared helpers, and client termination after each test.

## Compatibility

The website has no code that writes listings, applications, rosters or logs, and both sync flags are off, so nothing on the live site changes. Future client code must follow "What a client must do" in the README. Data already in a real database, if any, was not inspected; listings deleted before this revision would have no tombstone.

## Website queries

The only collection query in the website is the signed-in user's favorites, which stays allowed. Tests record the filters future queries need: `status == published` (listings, curated), `leaderUid`, `applicantUid`, `targetId`, `reporterUid` equal to the permitted value.

## Still open

| Item | Why it is open | Recommendation |
| --- | --- | --- |
| Curated schemas | No approved field list exists for any collection, so no allowlists were invented | Approve fields per collection |
| Homepage settings fields | Only `maintenanceMode` is evidenced in the project | Approve any further public fields |
| Duplicate cards | No approved identity rule. Only `manageCards` staff can create cards, but they can create duplicates | Approve a key such as brand + model, then enforce a unique `cardKeys/{key}` record |
| Version pairing | A card can change without a snapshot (deferred in Phase 1) | Require a `version` field and matching snapshot |
| Staff UIDs in public documents | Removing them changes the data model | Move staff stamps to staff-only subdocuments |
| Audit coverage | Logs for card, content, badge, report, settings and decision actions are checked but optional; match writes have no action; one change can be logged twice | Decide which actions are mandatory |
| Deleted tournaments and cards | A staff member recreating the same ID inherits registrations or versions | Apply tombstones to these too |
| Blocked leader | Can still read applications and the roster | Decide whether blocking should also stop reads |
| Spam and quota | No listing limit or rate limits; unverified email accounts can write | Owner decision |
| Other self-actions | Staff can award themselves badges or handle their own report | Owner decision |

### Decisions to confirm

- **Reviewed revision:** a new mechanism (`reviewedRevision`) used to stop unseen edits being approved.

### Still undecided, unchanged

Sensitivity upper limit and integer rule, team and guild listing limits, rate limits, reapplying after rejection, database region, detailed validation formats.

## Dependencies

`npm audit` in `tests/rules` reports 7 moderate findings, the same count as 4.3, in `glob`, `minimatch` and packages depending on them, all under `firebase-tools`. They are development tools and not part of the site. Some offer no fix, and the automated one downgrades `firebase-tools` to 13.11.2, a breaking change. I recommend leaving them and rechecking on the next `firebase-tools` release.

## To get the official result

1. On GitHub, upload the changed files to a **new branch** and open a pull request. The rules workflow runs on the pull request.
2. Do not merge yet. A merge to `main` triggers the Pages deployment.
