# Milestone 3, part 1: team and guild workflow service. Not launched, not independently reviewed.

Implemented and tested (hidane stand-in, NOT the official emulator): create, edit and close listings; apply; accept; reject; cancel; end membership with history; reapply; decision notifications. Tested for both teams and guilds, including two players applying at once and a repeated decision.

Results: 369 emulator tests passed in each of two runs; 7 unit tests; production build succeeded. An earlier pair of runs failed 2 tests (unfiltered history query); fixed.

NOT built: every team/guild screen (the service is not used by any page yet), moderator publishing calls, notification centre, submitted/closure notifications, account items (browser test of the profile form, sign-in verification, profile browsing, persistent favorites), tournaments and later features.
Not tested: two staff deciding the same application at once; closing while someone applies.

Needs a rules change (proposed file): notifications can only be created for accept/reject decisions. "Application submitted", other status changes and "listing closed" are refused.
Owner decision still open: reapplying after rejection (currently refused; cancelled applications can be deleted and resubmitted under the rules).

Production changes: none. No rules, workflow or sync-flag change; no deployment or push.
