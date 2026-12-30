# Milestone 2, part 2. Not launched, not independently reviewed.

Implemented and tested on the emulator (hidane stand-in, NOT official):
- Brand formatting: stored and typed brand IDs are compared normalized; spaces, hyphens, underscores and case are ignored.
- Concurrent saves: a losing save retries (up to 5 times); versions stay sequential and earlier ones are kept.
- Editing a card's identity refuses a collision and never overwrites a renamed card.
- Public profile load/save service.

Implemented, NOT tested: profile edit form (never opened in a browser; hidden while PROFILE_SYNC_ENABLED is false).

Existing from Phase 1, NOT verified: registration, Google and email sign-in, favorites (switched off).

Not built: browsable player profiles, team and guild creation, applications, decisions, status tracking, notifications, card admin screen.

Results: 7 unit tests; 367 emulator tests in each of two runs; production build succeeded. A first second-run had 3 failures from leftover test data; fixed by clearing the database before the card tests.

Limits: the proposed rules do not enforce card uniqueness (a direct write, or two admins renaming/creating at the same instant, can duplicate). Each card save reads every card. No rules file changed.

Production changes: none. No deployment or push.
