# Milestone 3, part 2: reapplication policy. Not launched, not independently reviewed.

Policy implemented in firestore.rules.proposed and membership.js: reapply after rejection, cancellation, leaving or removal; fresh ID each time (first is listingId_uid, later ones listingId_uid_random); old records are never overwritten or deleted by the applicant; one current application per player per listing, tracked in applicationSlots/{teams|guilds}_listingId_uid; members and closed listings refused. Tournament registrations are unchanged. The Super Admin's existing delete right is unchanged.

Tests (hidane stand-in, NOT the official emulator): 369 passed in two runs; 7 unit tests; build succeeded.
Two older tests changed to match the policy: cancelled records can no longer be deleted; reapplying creates a new record.
The submit-while-closing test only confirms both orders are handled and that later applications are refused. It does not force a particular interleaving.

Risk: the new slot lookups add document reads per batch. Firestore limits these, and only the official emulator (GitHub workflow) can confirm the batches stay within limits.

NOT done: all team/guild screens, notification center, submission and closure notifications, registration/sign-in verification, profile browsing, persistent favorites, tournaments and later features.

Production changes: none. firestore.rules unchanged. firestore.rules.proposed changed (not published). No push or deployment.
