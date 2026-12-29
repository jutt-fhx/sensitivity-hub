# Free Fire Community Hub: Owner-Approved Policies (concise)

Condensed from the owner's handover (kept verbatim in MASTER-HANDOVER.md inside the project ZIP) plus the two policies approved on 2026-12-28. If wording differs, the owner's original wording governs. The owner has final authority; only the owner may change these.

## 1. Project and architecture
- Free Fire Community Hub. Repo `jutt-fhx/sensitivity-hub`. Firebase project `free-fire-community-hub-8565b`. GitHub Pages hosting.
- HTML, CSS, vanilla JavaScript, Vite, Firebase modular SDK. Node.js >=24.12.0. Initial Firebase plan: Spark/free.
- This is an existing project: never restart it, replace its architecture, or migrate framework, hosting or database without explicit approval.
- Claude: primary developer. ChatGPT: independent architect, reviewer, security auditor, coordinator.

## 2. Approved scope (25 features; add no other product modules)
Homepage; Sensitivity Cards; Player Profiles; Find a Team; Tournaments; Guild Hub; Character Combos; Free Fire Glitches; News and Updates; Character Library; Weapon Library; Map Information; Event Calendar; Global Search; Notification Center; User Badges; Team Rankings; Guild Rankings; Tournament Brackets; Card Version History; Duplicate Card Detection; Customizable Homepage; Super Admin Dashboard; CSV Export; Database Backup and Restore.
No approved feature may silently disappear.

## 3. Communication and prohibited features
Applications only. Allowed: team applications, guild applications, tournament registrations, acceptance and rejection, status tracking, notifications.
Prohibited: private messaging, public comments, live chat, social sharing.
Never implement: sensitivity generator; HUD generator or settings; sensitivity comparison; pro-player settings; Free Fire MAX settings; headshot presets; DPI calculator; FPS recommendations; graphics recommendations; gaming tips/tutorials; FAQ; Contact page; Feedback page; PWA; SEO features; RAM filtering.
Sensitivity Cards are a ready-made library, not a generator. RAM and DPI are display-only. The sensitivity numeric range is unresolved: never invent one.

## 4. Design
Premium black and gold: deep black backgrounds, dark charcoal surfaces, metallic gold accents, bright gold highlights, readable white/light-grey text. Google sign-in button is text-only. Never restore the old red theme. Responsive desktop and mobile.

## 5. Roles and authorization
- Roles: Original Super Admin/Owner, Admin, User. Preserve all 13 permission types.
- Admin creation and permission management are Console-only. The owner creates additional full-power Super Admins in the Firebase Console.
- No self-assigned privileges, no client writes to admin documents, never trust client-provided roles, no privilege escalation.
- Server-enforced Firestore authorization. Owner protection.
- Deactivated admins can be blocked; the original owner and active administrators stay protected.
- **No account, including Super Admin, may approve its own submission, application or listing.**
- Never weaken access controls to make tests pass.

## 6. Sensitivity-card identity
- Identity = brand + device model + RAM variant + Android version. Same normalized identity is a duplicate.
- Normalization covers capitalization, extra spaces, hyphens, underscores.
- DPI and sensitivity values do not determine identity.
- Same identity with different values updates the existing card through version history. No duplicate device cards.
- RAM and DPI are never search filters. Preserve historical versions. Concurrent saves must not collide on version numbers.

## 7. Team and guild applications
Reapplication is allowed after rejection, cancellation, leaving or removal.
1. Every new application gets a fresh ID.
2. Previous application records are preserved.
3. One pending application per player per listing.
4. Rejected players may apply again.
5. Cancelled players may apply again.
6. Players who left may apply again.
7. Removed members may apply again.
8. Active members cannot apply to the same listing again.
9. Closed listings cannot receive applications.
10. No application history deletion.
11. No self-approval.
12. Listing IDs stay reserved after closure.
13. Leaders close listings instead of deleting them.
14. Membership history is preserved.
15. Decisions and status changes stay auditable.

## 8. Listing verification
Substantive content edits clear verified status and rank. Operational toggles must not unnecessarily clear verification.

## 9. Permanent listing closure (approved 2026-12-28)
1. A closed team or guild listing remains permanently closed.
2. Leaders cannot reopen it.
3. Moderators cannot reopen it.
4. Super Admin cannot reopen it through ordinary listing-edit operations.
5. Direct Firestore writes must not bypass permanent closure.
6. Historical listing records remain preserved.
7. Pending applications cannot be accepted after closure.
8. New membership additions cannot bypass closure.
9. Cancellation and rejection remain available.
10. Adversarial Firestore rules tests must cover direct attempts to reopen.
Required mechanism: server-enforced immutable closure state or equally secure. Never only front-end buttons or client validation.

## 10. Private player identity (approved 2026-12-28)
- With no public profile, or public visibility not enabled, display exactly `Player`.
- Never append UID fragments; never expose partial account identifiers through roster labels.
- Keep public profiles working for players who opted in; keep authorized membership and moderation functions.
- Tests must cover missing, private and public profiles.

## 11. Firebase and production restrictions
- Production `firestore.rules` stays DENY-ALL. `firestore.rules.proposed` is an unpublished candidate.
- Without explicit owner authorization for that particular action: do not deploy proposed rules, modify production rules, modify live Firebase data, publish the website, merge a PR, or push to GitHub. (Current instruction also: do not access live data.)
- Passing tests does not authorize deployment.
- No service-account credentials in the front end. No unapproved Cloud Functions. No Firebase Storage. No paid dependencies without approval.
- Do not enable synchronization while required rules are unpublished. Features needing unavailable permissions stay disabled in production.

## 12. Testing and delivery
- Each substantial milestone: unit, integration, emulator, browser (desktop and mobile), regression tests; production build; test logs; known-issue report.
- Label every feature: Planned, Implemented, Tested, Verified, Disabled in production, Deployed.
- Never present stand-in (Hidane) results as official Firebase Emulator results.
- Part 4 final verification requires the official Firestore Emulator, Node 24.12+, Java 25+, with no substitute. **Tournaments must not start until the owner accepts the verified Part 4 checkpoint.**
- Deliver: complete independently extractable project ZIP (never only a partial one), SHA256SUMS.txt (every hash verified), implementation report, unit, integration, emulator and browser logs, screenshots, build log, changed-file list, production and proposed rules hashes, remaining issues, exact production-change statement, MASTER-HANDOVER.md.
- Near a conversation limit: pause safely and deliver a full checkpoint with a handover covering completed and incomplete work, bugs, test results, Node version, emulator type, rules hashes, next task, approved decisions and unauthorized actions.
- Do not re-ask approved policies or known project facts; raise only real owner decisions; report limitations honestly.

---

## Review notes (implementation status, not policy)
- Sections 9 and 10 are implemented in the **unpublished** proposed rules and app code; tested on Hidane only. **The official emulator has not been run.**
- Implementation choice to review: a closed listing also cannot be edited or deleted by any client, Super Admin included (to meet "records preserved"). The Firebase Console bypasses all rules.
- The moderation screen's decision history shows a deciding moderator's full ID to staff (audit record, not a roster label).
- Still undecided: sensitivity numeric range; per-user listing limit.
- The header comment in firestore.rules.proposed still calls the reapply policy unresolved; section 7 settles it.
