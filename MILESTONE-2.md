# Milestone 2 (part): duplicate-card identity. Not launched, not independently reviewed.

Approved rule: brand (brandId) + device model + RAM + Android version. Case and extra spaces are ignored; "8GB" = "8 GB"; "Android 14" = "14".

Done: `src/data/cardIdentity.js`; `src/services/cardAdmin.js` saves a new card or versions the matching one.

Tests: 7 unit tests; 363 emulator tests (361 rules + 2 card integration) on the hidane 0.7.0 stand-in, not the official emulator. Production build succeeded.

Limits:
- No admin screen calls saveCard yet.
- The proposed rules do NOT enforce uniqueness: a direct client or Console write can still create a duplicate, or change a card without a version.
- A card first created in the Console has no snapshot of its original values.
- A card recreated after deletion continues the same identity's version history.

Milestone 2 NOT done: registration/sign-in verification (code exists from Phase 1, untested), profile pages and editing, persistent favorites (code exists, switched off), team and guild creation, applications, decisions, status tracking, notifications.

Production changes: none. firestore.rules, firestore.rules.proposed, workflows and sync flags are unchanged. Nothing pushed or deployed.
