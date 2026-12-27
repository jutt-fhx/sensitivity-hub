# Revision 4.4: security verification preparation

Prepared by Claude, December 2026. Starting point: the corrected Revision 4.4 checkpoint. Rules were not changed in this step.

## Status

| Item | Result |
| --- | --- |
| Official Firestore emulator | **NOT EXECUTED** |
| GitHub Actions for 4.4 | **NOT EXECUTED** |
| GitHub branch and Pull Request | **NOT CREATED** on GitHub: no push access. A local branch and upload package are prepared |
| Stand-in emulator (hidane 0.7.0), corrected rules | 361 passed, 0 failed, in two runs |
| Stand-in, same suite on uncorrected 4.4 rules | 346 passed, 15 failed (14 self-approval, 1 reviewed revision) |
| Node v24.24.0 clean install and build | Succeeded |
| `npm audit` | Website 0; test tooling 7 moderate (unchanged) |
| Production rules | Unchanged |
| Merge, deployment, Firebase changes, Phase 2 | None |

Stand-in results are not official results. GitHub `main` was at commit `bc91619` with no other branch or pull request.

## 1. Super Admin self-approval

All six cases are denied, for both the original and an additional Super Admin. Tests are under `4.4c nobody approves their own submission`: card submissions (approve and reject), tournament registrations, team applications, guild applications, team listing publish, guild listing publish, and guild verify/rank. Teams have no verify or rank. These existed already; the one change splits the team and guild publish tests apart (343 to 345 tests). Each fails when the old exemption is restored.

## 2. Review of open items

16 tests under `open:` record what the rules allow today. **A pass there means the gap exists.** All reproduce on the stand-in only.

### A. Confirmed technical gaps (behaviour contradicts an approved feature or order)

| ID | Confirmed behaviour | Conflicts with | Smallest proposed fix | Owner input needed for the fix |
| --- | --- | --- | --- | --- |
| T1 | A card recreated under a deleted ID inherits its version history. Needs a Super Admin delete, then staff recreate | Card Version History | Tombstone on card deletion, as for listings | Approval to change card deletion |
| T2 | A recreated tournament inherits registrations; a recreated badge inherits awards | Integrity of registrations and badges | Tombstones for tournaments and badges | Same |
| T3 | A card can change with no version snapshot | Card Version History; 4.4 order item E | Require a `version` field and a matching snapshot in the same batch | Approval of the new field |
| T4 | Most staff actions need no log, and profile takedown, user-profile deletion, match writes and version appends have no permitted log action | "Maintain admin activity logs"; 4.4 order item C | Add the missing actions, then make chosen ones mandatory | Which actions are mandatory |
| T5 | One change can carry several log entries | Audit integrity | Require a `logId` on the changed document | None for the principle; it touches many write shapes |

T1 and T2 need staff access, including a Super Admin deletion, so an ordinary user cannot exploit them.

A further low edge, found by reading and not tested: if a tombstone is created in the Console first, a later client deletion by a Super Admin needs no log.

### B. Confirmed behaviour that needs an owner decision

| ID | Confirmed behaviour | Question for the owner | Cost or trade-off |
| --- | --- | --- | --- |
| D1 | Duplicate cards and identical submissions are accepted. Duplicate Card Detection is an approved feature with no defined identity | What makes two cards the same? For example brand, model, RAM, Android version | Rules can then enforce a unique key record |
| D2 | Staff UIDs are public in cards, curated content, badges, awards, matches, settings and published listings | Must they be hidden? | Stamps move to staff-only documents; changes every staff write |
| D3 | Curated documents accept any extra field, which becomes public | Which fields does each collection have? | Needs one field list per collection |
| D4 | A blocked leader can still read applications and the roster | Should blocking stop reads too? | Blocked leaders also lose sight of their team |
| D5 | An admin blocked while deactivated, then reactivated, keeps staff writes (the block still stops some actions) | Should a block override staff powers, or should reactivation include unblocking? | An extra lookup on staff writes |
| D6 | Staff can award themselves badges | Allowed? | With one staff account, the owner could not hold a badge |
| D7 | Staff can handle their own report, or one about their own listing | Allowed? | Needs a second staff account if forbidden |
| D8 | An unverified email account can create unlimited listings and reports | Limits, and must email be verified? | Rules can do per-user cooldowns and counters without paid services. They do not stop mass account creation |

No values or policies were chosen for any of these.

## 3. Also still undecided

Sensitivity upper limit and integer rule, listing limits, reapplying after rejection, database region, detailed validation formats.

## Changed files in this step

`tests/rules/rules.test.js`, `README.md` (test count and report link), `REVISION-4.4-REPORT.md` (note at top), `REVISION-4.4-VERIFICATION-REPORT.md` (new), `test-output/rev4-4/`, `SHA256SUMS.txt`.

## To get the official result

1. Create a new branch `revision-4.4-security` by uploading the files in the upload package.
2. Open a pull request into `main`. The `Firestore rules tests` workflow runs automatically.
3. Do not merge. A merge to `main` deploys the site.

Expected if the official emulator agrees with the stand-in: 361 passed. A different result is possible, for example from rule compilation or document-lookup limits.
