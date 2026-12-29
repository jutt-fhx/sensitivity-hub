# Milestone 3, part 4 - owner policies (2026-12-28). Read this section first.

**STATUS: NOT READY FOR ACCEPTANCE. Official Firestore emulator verification has NOT been run.**
The emulator download (storage.googleapis.com) is blocked in the build environment, and firebase-tools needs Java 25+ (Java 21 here).
No emulator version, official results or rule-read-limit results exist. Attempt log: test-output/milestone-6r3/official-emulator-ATTEMPT.txt.
To complete: on a machine with internet, Node >=24.12 and Java 25+: `cd tests/rules && npm ci && bash run-official.sh` (the GitHub workflow runs the same script if the owner pushes).
The script has never completed a successful run.

## Policy 1: permanent closure (proposed rules, unpublished)
- A listing stored as 'closed' cannot be updated or deleted by any client: leader, moderator or Super Admin. Enforced by notFinal() on every listing update and delete rule.
- Consequences: no verified/rank changes and no Super Admin deletion of a closed listing. Only the Firebase Console, which bypasses all rules, can change one.
- Accepting and roster additions after closure remain refused; cancel and reject still work.
- The leader is now asked to confirm before closing.

## Policy 2: private identity
- Without a public profile a player is shown as exactly 'Player'. Public profiles (opt-in) show the nickname with a link.
- The moderation screen's leader link follows the same rule. Its decision history still shows the full ID of another moderator to staff, to record who decided.

## Results (Node 24.24.0)
- Unit 7/7. Rules and service 404/404, two runs (hidane stand-in, NOT official).
- The new closure tests fail against the previous rules (9 failures), so they detect reopening.
- Browser: three consecutive runs, 23 PASS lines each; Google sign-in NOT TESTED. Auth emulator official, Firestore hidane.
- Production build succeeded; production-mode preview shows none of the new features.

## Test changed in rules.test.js
'operational changes keep verification and rank' expected a leader to reopen a closed listing; it now expects refusal.

---

# Earlier reports (superseded where they differ, including "awaiting confirmation" items)

# Milestone 3, part 4 - corrections (2026-12-28). Read this section first.

**Official Firestore emulator verification: NOT DONE.** It could not run here (download host blocked; firebase-tools also needs Java 25+, this machine has 21).
No emulator version, official results or rule-read-limit results exist. See test-output/milestone-6r2/official-emulator-ATTEMPT.txt.
To run it on a machine with internet, Node >=24.12 and Java 25+: `cd tests/rules && npm ci && bash run-official.sh`, then keep official-emulator.log.
The GitHub workflow now runs the same script. Tournaments must not start before this passes.

## Corrections made (proposed rules only, unpublished)
1. Direct roster reads: leader, permitted moderator, current member, or own record. A public profile no longer grants access.
2. No acceptance after closure (leader and moderator), including in the same batch as the closure; no roster entry can be added after closure either. Cancel and reject still work. The leader screen hides Accept.
   LIMIT: until closure is made permanent (item 3), a leader can still reopen a closed listing by direct write and then accept.
3. Closure permanence: NOT changed; awaiting owner confirmation.
4. "Player abc123" fallback: NOT changed; awaiting owner confirmation.

## Results (Node 24.24.0)
- Unit 7/7. Rules and service 395/395, two runs (hidane stand-in, NOT official), including accept-vs-close and simultaneous-decision tests. A stand-in does not show real concurrency or limit behaviour.
- Browser: three consecutive runs, 21 PASS lines each, Google sign-in NOT TESTED. Auth emulator official, Firestore hidane.
- Production build succeeded; production-mode preview shows none of the new features.

## Correction to the report below
The browser test failed once during this work with an empty profile field. Cause: the test typed while the sign-up dialog was still open (confirmed in two reproductions), which a user cannot do. The test now waits for the dialog to close.
The first part 4 report attributed a similar failure to late profile loading. That was probably this same test timing. Disabling fields while loading remains a valid safeguard, but there is no evidence users hit either path.

## Tests changed in rules.test.js
Two tests that expected public-profile roster reads now expect refusal; one assertion now lets a current member read another member.

---

# Original part 4 report (results and rules hashes below are superseded)

# Milestone 3, part 4 (file series: MILESTONE-6). Not launched, not independently reviewed.

## Status labels
All items below are Implemented and Tested locally, Disabled in production, not Deployed.
None is Verified against the official Firestore emulator.

- Moderation screen (#/moderation): pending/published/rejected/closed; publish or reject pending listings; no buttons on your own listing.
- Decision history: {teams|guilds}/{id}/reviews/{logId}, immutable, with a snapshot of the judged content.
- Member list for current members; names link to public profiles where the player opted in.
- Notifications: application received, membership ended (left/removed), listing closed; read/unread.
- Public player directory and profile page.
- Persistent favorites (on only with emulators).
- Sign-out and existing-account sign-in: tested.
- Google sign-in: button and code exist; NOT TESTED (popup needs apis.google.com, blocked in this environment).

## Bugs fixed
- Profile fields accepted typing before the saved profile loaded, which then blanked it.
- Auth updates for the same account redrew account pages.
- Saving a listing with no changes sent it back to moderation (empty vs missing fields).
- Textarea text was nearly invisible on the dark theme.

## Proposed-rules changes (unpublished)
- Publish/reject of a PENDING listing needs a matching review record and the unchanged revision. Takedowns of published listings are unchanged.
- Current members may list their roster and read their own unpublished listing. Direct reads of other private members are still refused.
- Three new fixed-template notification creates.

## Tests changed (rules.test.js)
- Moderation helper now also writes the review record for pending decisions.
- Two roster tests now expect current members to be able to list (new requirement); one renamed to match.

## Results (Node 24)
- Unit: 7/7. Rules and service: 383/383, two runs (hidane 0.7.0 stand-in, NOT official).
- Browser: 19 PASS lines, 1 NOT TESTED (Google). Auth: official emulator. Firestore: hidane.
- Production build succeeded; production-mode preview shows none of the new features.
- tests/browser/flow.py and run-used.sh (part 3) are superseded by part4.py / run-part4.sh and were not re-run.

## Remaining issues
1. Official Firestore emulator not run (its download host is blocked). Batched writes (apply, especially reapply; accept; leave) now read more documents and the official 10/20 rule-read limits are unconfirmed. Do this before any publish: .github/workflows/rules-tests.yml.
2. Google sign-in untested.
3. Listing-closed notices are sent one by one after closing; if the leader's browser dies midway some are missed, with no resend.
4. Received/ended notices are sent by the app but not forced by the rules. Repeated apply/cancel can fill a leader's notifications.
5. Moderation screen has no takedown/close/verify/rank controls (rules allow them; not requested for this part).
6. Leaders get no notice when a listing is published or rejected (not requested).
7. Player directory shows at most 60 profiles; no paging.
8. Favorites have no separate "my favorites" view.

## Owner decisions needed (behaviour unchanged here; found by reading the rules)
- A leader can still accept an already-pending application after closing the listing. Block it?
- A leader can return a closed listing to pending by editing it through the rules (the screen hides this). Should closure be permanent?
- Members without a public profile now appear to fellow members as "Player abc123". Acceptable?

## Production changes
None. firestore.rules unchanged (deny-all). No push, merge, deployment or live data access.
