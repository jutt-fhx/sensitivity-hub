# Milestone 3, part 3: team, guild and notification screens. Not launched, not independently reviewed.

Screens (src/pages/listings.js, notifications.js): browse, detail, create, edit, close, apply, cancel, accept, reject, remove, leave, applicant's history; leader sees applications and members; notifications with read/unread and links. They are enabled only with VITE_USE_EMULATORS=true, so the production build is unchanged for visitors.

Tested in headless Chromium at 390px and 1280px: email registration, profile save, and the full team and guild workflows. Auth: official Firebase Auth Emulator. Firestore: hidane stand-in (NOT official). Listing approval was simulated by an emulator admin write. Rules/service tests (including simultaneous decisions and submit-while-closing) and unit tests are in the logs.

tests/browser/run-used.sh is the exact script used; it contains sandbox paths and calls a small rules loader that is not included.

NOT tested: Google sign-in, sign-in/sign-out of an existing account, edit-listing and mark-unread clicks, every screen at both widths with data (leader views desktop, player views mobile).
Known: right after sign-up the profile page re-renders, which clears anything typed in the first moments.
NOT built: moderator approval screen (listings stay pending without it); notifications for application received, membership ended and listing closed (need proposed-rules changes); member list for ordinary members; names link to no profile page; public profile browsing; persistent favorites; tournaments and later features.

Production changes: none. Both rules files unchanged in this step. No push or deployment.
