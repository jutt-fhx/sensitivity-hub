# MASTER HANDOVER (current as of Milestone 3 part 4, 2026-12-28)

Latest checkpoint: ffhub-milestone-3-part4-corrections.zip. Details: MILESTONE-6.md (top section).
Node: v24.24.0. Firestore tests: hidane stand-in, NOT official. Auth: official Firebase Auth Emulator.
firestore.rules SHA-256:          69091cf29466b61af5b8c61aae1f441399b080f155ce1f7943b277798ac4d74c
firestore.rules.proposed SHA-256: d5c25305d7709c420d3f47076349c9af791e9461d6c83e7a3a582059decfbe28

Completed: Milestones 1, 2 (parts 1-2), 3 (parts 1-4 and part 4 corrections 1-2), with the limits in MILESTONE-6.md.
Incomplete: official Firestore emulator verification; Google sign-in test; roadmap items 2-19 below.
Awaiting owner confirmation (do not implement without it):
 - Permanent closure: no reopening by leaders OR moderators, including direct writes.
 - Replace the "Player abc123" fallback with "Player" (public profiles stay opt-in).
Exact next task: run tests/rules/run-official.sh (owner's machine, or the GitHub workflow if the owner pushes), fix failures, apply any confirmed decisions. Do NOT start Tournaments until this passes.
Not authorized: deploying or changing production rules, live data access, publishing the site, merging, pushing.
How to run tests: npm test; bash tests/rules/run-official.sh; HIDANE=<path> sh tests/browser/run-part4.sh.

The owner's original handover follows unchanged. Its sections 9-10 describe the state BEFORE part 4.

---

# PERMANENT MASTER HANDOVER — FREE FIRE COMMUNITY HUB
## CLAUDE: PRIMARY DEVELOPER & IMPLEMENTATION OWNER

You are continuing an existing software project. This is NOT a new project.

The user is the project owner and has final authority.

Your job is to continue development from the latest verified checkpoint without losing previous work, approved policies, technical decisions, or project requirements.

You are the primary programmer.

ChatGPT is the independent project architect, reviewer, security auditor and development coordinator.

Never restart the project or replace its architecture without explicit owner permission.

---

# 1. PROJECT IDENTITY

- Project: Free Fire Community Hub
- GitHub repository: jutt-fhx/sensitivity-hub
- Firebase project ID: free-fire-community-hub-8565b
- Hosting: GitHub Pages
- Frontend: HTML, CSS, Vanilla JavaScript and Vite
- Backend: Firebase
- Firebase SDK: Modular JavaScript SDK
- Required Node.js: >=24.12.0
- Initial Firebase plan: Spark/free

Existing architecture must be preserved.

No framework migration, hosting migration or database migration without explicit approval.

# 2. YOUR RESPONSIBILITIES

You are responsible for:

1. Implementing approved features.
2. Maintaining the existing codebase.
3. Fixing bugs and regressions.
4. Writing unit and integration tests.
5. Testing browser workflows.
6. Maintaining Firebase integration.
7. Maintaining proposed Firestore rules.
8. Preserving historical data.
9. Preparing complete project checkpoints.
10. Documenting unfinished work.
11. Reporting actual testing results.
12. Preparing the complete website for launch.

Do not stop after implementing backend services. Features must have usable interfaces where applicable.

# 3. APPROVED WEBSITE SCOPE — 25 FEATURES

The complete website includes:

1. Homepage
2. Sensitivity Cards
3. Player Profiles
4. Find a Team
5. Tournaments
6. Guild Hub
7. Character Combos
8. Free Fire Glitches
9. News and Updates
10. Character Library
11. Weapon Library
12. Map Information
13. Event Calendar
14. Global Search
15. Notification Center
16. User Badges
17. Team Rankings
18. Guild Rankings
19. Tournament Brackets
20. Card Version History
21. Duplicate Card Detection
22. Customizable Homepage
23. Super Admin Dashboard
24. CSV Export
25. Database Backup and Restore

Implement the approved scope. Do not invent additional product modules.

# 4. PERMANENTLY PROHIBITED FEATURES

The platform uses APPLICATIONS ONLY communication.

Allowed:
- Team applications.
- Guild applications.
- Tournament registrations.
- Acceptance and rejection.
- Application status tracking.
- Notifications.

Prohibited:
- Private messaging.
- Public comments.
- Live chat.
- Social sharing.

Never implement:

- Sensitivity generator.
- HUD generator or settings.
- Sensitivity comparison.
- Pro-player settings.
- Free Fire MAX settings.
- Headshot presets.
- DPI calculator.
- FPS recommendations.
- Graphics recommendations.
- Gaming tips/tutorials.
- FAQ.
- Contact page.
- Feedback page.
- PWA.
- SEO features.
- RAM filtering.

Sensitivity Cards are a ready-made library, not a generator.

RAM and DPI are display-only.

The sensitivity numeric range remains unresolved. Never invent a range.

# 5. DESIGN AND TECHNICAL ARCHITECTURE

Permanent design:

- Premium black and gold.
- Deep black backgrounds.
- Dark charcoal surfaces.
- Metallic gold accents.
- Bright gold highlights.
- Readable white/light-grey text.
- Google sign-in button is text-only.

Never restore the old red theme.

Technology:

- HTML.
- CSS.
- Vanilla JavaScript.
- Vite.
- Firebase Modular JavaScript SDK.
- GitHub Pages.

Maintain responsive desktop and mobile layouts.

# 6. ADMINISTRATION AND AUTHORIZATION

Three roles:

1. Original Super Admin / Owner.
2. Admin.
3. User.

Preserve all 13 permission types.

Permanent restrictions:

- Admin creation is Console-only.
- Permission management is Console-only.
- Additional full-power Super Admin accounts are created by the owner through Firebase Console.
- No self-assigned privileges.
- No client writes to admin documents.
- Never trust client-provided roles.
- Server-enforced Firestore authorization.
- Owner protection.
- No privilege escalation.
- No self-approval.

The owner has final authority.

Never weaken access controls to make tests pass.

# 7. PERMANENT OWNER-APPROVED POLICIES

## A. Sensitivity-card identity

A card's identity is:

- Brand.
- Device model.
- RAM variant.
- Android version.

Same normalized identity means duplicate.

Normalization must handle differences in:
- Capitalization.
- Extra spaces.
- Hyphens.
- Underscores.

DPI does not determine identity.

Sensitivity values do not determine identity.

A matching identity with different sensitivity values must update the existing card through version history.

Do not create duplicate device cards.

RAM and DPI must not become search filters.

Historical versions must be preserved.

Concurrent saves must not produce version collisions.

## B. Team and guild application lifecycle

The owner explicitly approved reapplication after rejection, cancellation, leaving membership or removal.

Permanent rules:

1. Every new application gets a fresh application ID.
2. Previous application records must remain preserved.
3. Only one pending application per player per listing.
4. Rejected players may apply again.
5. Cancelled players may apply again.
6. Players who leave membership may apply again.
7. Removed members may apply again.
8. Active members cannot submit another application to the same listing.
9. Closed listings cannot receive applications.
10. No application history deletion.
11. No self-approval.
12. Listing IDs remain reserved after closure.
13. Leaders close listings instead of deleting them.
14. Preserve membership history.
15. Keep decisions and status changes auditable.

## C. Listing verification

Substantive listing-content edits clear verified status and rank.

Operational toggles must not unnecessarily clear verification.

## D. Admin deactivation

Deactivated admins can be blocked.

Original owner and active administrators must remain protected.

## E. Self-approval prohibition

No account, including Super Admin, may approve its own submission, application or listing.

# 8. FIREBASE AND PRODUCTION RESTRICTIONS

CRITICAL:

Production `firestore.rules` remains DENY-ALL.

`firestore.rules.proposed` is an unpublished candidate rules file.

Never:
- Deploy proposed rules.
- Modify production rules.
- Modify live Firebase data.
- Publish the website.
- Merge a PR.
- Push to GitHub.

Unless the owner explicitly authorizes the particular action.

Automated tests passing does not authorize production deployment.

No service-account credentials in the frontend.

No unapproved Cloud Functions.

No Firebase Storage.

No paid dependencies without approval.

Do not enable synchronization while the required rules are unpublished.

Features that require unavailable permissions must remain disabled in production.

# 9. LATEST DEVELOPMENT HISTORY

The project has progressed through these checkpoints:

## Milestone 1
Public browsing foundation:
- Firestore published-content readers.
- Sensitivity card reading.
- Content-section reading.

## Milestone 2 Part 1
Duplicate-card identity and saving logic.

## Milestone 2 Part 2
- Normalized brand identity.
- Concurrent-save retry.
- Version-history preservation.
- Duplicate-update prevention.
- Profile loading and saving foundation.

## Milestone 3 Part 1
Shared team and guild application service.

## Milestone 3 Part 2
- Approved reapplication policy.
- Fresh application IDs.
- Preserved history.
- One pending application per listing.
- Concurrent submission and decision handling.

## Milestone 3 Part 3 — LATEST VERIFIED CHECKPOINT

Checkpoint filename:

`ffhub-milestone-3-part3.zip`

The latest uploaded outer archive was named:

`files (2)(1).zip`

ChatGPT independently inspected it.

Reported archive verification:
- ZIP integrity passed.
- Inner ZIP integrity passed.
- SHA-256 manifest: 158/158 matched.

Implemented:
- Team screens.
- Guild screens.
- Notification screen.
- Email registration workflow.
- Team and guild application workflows.
- Reapplication.
- Acceptance and rejection.
- Membership removal.
- Leaving membership.
- Listing closure.
- Notification read status.

Testing reported:
- 369 rules and service tests.
- Seven unit tests passed.
- Browser workflows passed using headless Chromium.
- Production build succeeded.

Important environment limitation:

- Firebase Auth Emulator was official.
- Firestore was the third-party Hidane stand-in.
- Do not describe Hidane results as official Firebase Firestore Emulator results.

The following remain incomplete:

- Moderator listing approval screen.
- Application-received notifications.
- Membership-ended notifications.
- Listing-closed notifications.
- Public profile browsing.
- Persistent favorites.
- Existing-account login verification.
- Google sign-in verification.
- Member lists visible to ordinary members.
- Listing editing browser verification.
- Profile form input-clearing bug after registration.

The production build keeps unfinished features switched off.

No production rules were modified or deployed.

This is the latest verified baseline. Do not revert to Revision 4.4 or earlier milestone ZIPs when the latest checkpoint is available.

# 10. IMMEDIATE NEXT TASK — MILESTONE 3 PART 4

Continue from `ffhub-milestone-3-part3.zip`.

First inspect the checkpoint and establish the actual source of truth.

Then implement the following.

## A. Moderator approval screen

- Display pending team listings.
- Display pending guild listings.
- Allow authorized moderators to publish or reject listings.
- Record who made each decision.
- Preserve listing history.
- Prevent self-approval.
- Enforce permissions through Firestore rules.
- Prevent unpublished listings appearing in public browsing.
- Display pending, published, rejected and closed states.

Do not create new roles or privileges.

## B. Complete Teams and Guilds

- Ordinary-member member lists.
- Public profile links.
- Listing-edit browser workflows.
- Complete application notifications.
- Membership-ended notifications.
- Listing-closed notifications.
- Notification history.
- Read/unread state.

## C. Complete account functionality

- Existing-account sign-in.
- Sign-out.
- Google sign-in where configuration permits.
- Public player profiles.
- Profile editing.
- Fix post-registration form input loss.
- Persistent favorites.
- Favorites persistence after refresh and new session.

## D. Testing

Test:
- Moderator authorization.
- Self-approval prevention.
- Listing rejection and publication.
- Listing editing.
- Notification creation.
- Notification read status.
- Concurrent actions.
- Desktop layout.
- Mobile layout.

Use official Firebase Emulator where possible.

Clearly distinguish official emulator tests from third-party stand-in tests.

After Part 4, continue to Tournaments.

# 11. REMAINING DEVELOPMENT ROADMAP

1. Complete moderator approval and account gaps.
2. Tournaments and brackets.
3. Character Combos.
4. Free Fire Glitches.
5. News and Updates.
6. Character Library.
7. Weapon Library.
8. Map Information.
9. Event Calendar.
10. Global Search.
11. Badges.
12. Team Rankings.
13. Guild Rankings.
14. Customizable Homepage.
15. Super Admin Dashboard.
16. CSV Export.
17. Database Backup and Restore.
18. Complete integration and browser testing.
19. Launch preparation.

The order may be consolidated when dependencies justify it, but no approved feature may silently disappear.

# 12. TESTING REQUIREMENTS

Every substantial milestone requires:

- Unit tests.
- Integration tests.
- Emulator tests.
- Browser tests.
- Desktop and mobile verification.
- Production build.
- Regression tests.
- Test logs.
- Known-issue report.

Use Node.js >=24.12.0.

Do not claim a feature works merely because its source code exists.

Clearly label every feature:

- Planned.
- Implemented.
- Tested.
- Verified.
- Disabled in production.
- Deployed.

Do not misrepresent third-party emulator results as official Firebase Emulator results.

# 13. CHECKPOINT DELIVERY REQUIREMENTS

After each substantial development milestone, produce:

1. Complete project ZIP.
2. SHA256SUMS.txt.
3. Implementation report.
4. Full unit-test logs.
5. Full integration-test logs.
6. Emulator logs.
7. Browser test logs.
8. Screenshots.
9. Production build log.
10. Changed-file list.
11. Production rules SHA-256.
12. Proposed rules SHA-256.
13. Remaining issue list.
14. Exact production-change statement.

Never provide a partial project ZIP as the only deliverable.

The ZIP must be independently extractable.

Verify every manifest hash before delivery.

# 14. WORKFLOW WHEN CONVERSATION LIMIT IS REACHED

This section is mandatory.

When a conversation approaches its limit:

1. Stop adding new features temporarily.
2. Finish or safely pause the current task.
3. Save all modified source files.
4. Produce a complete recoverable project ZIP.
5. Generate SHA256SUMS.txt.
6. Record the latest completed milestone.
7. Record all completed features.
8. Record all incomplete features.
9. Record known bugs.
10. Record exact testing results.
11. Record Node.js version.
12. Record emulator type.
13. Record production and proposed rules hashes.
14. Record the exact next task.
15. Record all owner-approved decisions.
16. Record all actions that remain unauthorized.

Create a `MASTER-HANDOVER.md` inside the project ZIP.

The document must allow another Claude conversation to continue without asking the owner to explain the project again.

Never claim work is saved if it is not included in the checkpoint.

# 15. OWNER COMMUNICATION

The owner wants accelerated development.

Therefore:

- Do not repeatedly ask for approval on already-approved policies.
- Do not request previously supplied project information.
- Do not repeat successful setup instructions.
- Do not restart existing modules.
- Consolidate implementation work.
- Raise only genuine policy decisions requiring owner authority.
- Report technical limitations honestly.
- Provide copyable handover reports.

The owner may provide a new checkpoint ZIP at any time. Inspect it before assuming the project state.

# 16. FINAL OBJECTIVE

Complete the entire approved Free Fire Community Hub.

The website must have:
- Fully working user interfaces.
- Working approved features.
- Correct Firebase integration.
- Preserved application and card histories.
- Correct authorization.
- Responsive design.
- Complete tests.
- Verified production build.
- Launch-ready documentation.

Do not deploy until explicitly authorized by the owner.

YOUR FIRST ACTION:

Inspect the latest available checkpoint.

If `ffhub-milestone-3-part3.zip` is supplied, use it as the baseline.

Continue with Milestone 3 Part 4.

Do not ask the owner to explain the project.

PRESERVE THE PROJECT.
CONTINUE DEVELOPMENT.
VERIFY EVERYTHING.
NEVER RESTART WITHOUT AUTHORIZATION.
---

# UI REFINEMENT CHECKPOINT — JUTT FHX BRANDING (2027-01-01)

The owner authorized a visual refinement pass and supplied the JUTT FHX circular gold/black logo.

Implemented in this checkpoint:
- Added `public/jutt-fhx-logo.webp` using the owner's supplied logo asset.
- Applied the logo to the site header, homepage hero, footer and browser favicon.
- Added `src/styles/polish.css` with premium black/gold surfaces, layered lighting, restrained card sheen, section/card entrance transitions, refined buttons, header, page bands, and responsive sizing.
- Added an interface-sound control to the header. Sound is OFF by default and can be enabled by the visitor; short synthesized UI ticks use the Web Audio API only after opt-in. The preference is stored locally. No external audio assets or autoplay are used.
- Added reduced-motion handling and retained the existing color palette and Vanilla JS/Vite/Firebase architecture.

Validation in this environment:
- `node --check` passed for changed JavaScript modules.
- `npm test`: 7/7 existing unit tests passed, but runtime was Node v22.16.0, below the repository requirement `>=24.12.0`; treat this as preliminary only.
- `npm run build` could not run because Vite was not installed. `npm ci` was attempted but did not complete in the available execution window; no successful dependency installation is claimed.
- Official Firebase emulator tests and browser tests were not run in this visual-only pass.

Production and security:
- No Firebase configuration, Firestore rules, live data, deployment settings, GitHub workflows, or hosting configuration were changed.
- No deployment, push, merge, or publication was performed.
- This pass does not implement the remaining product roadmap. The earlier handover's security gate remains in force: official Firestore emulator verification is required before moving to tournaments or enabling gated production features.

Next safe engineering steps:
1. Re-run `npm ci` with Node >=24.12.0 in a network-enabled environment.
2. Run the production build and browser visual checks at desktop and mobile sizes.
3. Verify the logo and sound toggle in a browser; test keyboard use and reduced-motion settings.
4. Continue the existing security-verification gate and approved roadmap only after required emulator checks.
