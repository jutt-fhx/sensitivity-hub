# Free Fire Community Hub

Phase 1 foundation: HTML5, CSS3, vanilla JavaScript, Vite, Firebase (Authentication and Cloud Firestore, modular SDK), hosted on GitHub Pages.

## Requirements

- **Node.js 24.12.0 or newer (Node.js 24 LTS recommended).**
  The Firebase SDK packages used by this project (`firebase` 13.x) declare `"engines": { "node": ">=24.12.0" }`.
  Older versions, including Node.js 22, are not supported and may fail or print engine warnings.
- npm 10 or newer (bundled with Node.js 24).

Check your version with `node -v`. If you use a version manager:

```bash
nvm install 24 && nvm use 24
```

## Run locally

```bash
npm install                # or `npm ci` for an exact install from package-lock.json
cp .env.example .env       # optional: add your Firebase web app values to enable sign-in
npm run dev                # http://localhost:5173
```

Other commands:

```bash
npm run build              # production build into dist/
npm run preview            # serve the production build locally
```

Without a `.env` file the site still runs; sign-in is simply disabled and the sign-in dialog explains why.

## Firebase configuration

Copy `.env.example` to `.env` and fill in the `VITE_FIREBASE_*` values from
Firebase Console > Project settings > Your apps > Web app. These are public client identifiers, not secrets.
Never put service account keys, private keys, or Admin SDK credentials in this project. `.env` is git-ignored.

In the Firebase console, also:

1. Enable the **Google** and **Email/Password** sign-in providers (Authentication > Sign-in method).
2. Add your GitHub Pages domain (for example `your-user.github.io`) to Authentication > Settings > Authorized domains.

`firestore.rules` is **deny-by-default**: every read and write is blocked until reviewed rules are written.

## Deploy to GitHub Pages

1. Push this project to a GitHub repository on the `main` branch.
2. In **Settings > Pages**, set **Source** to **GitHub Actions**.
3. In **Settings > Secrets and variables > Actions**, add these repository secrets:
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`,
   `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`.
4. Push to `main`. The workflow in `.github/workflows/deploy.yml` builds with **Node.js 24** and publishes `dist/`.

The site uses hash-based routing (`#/path`) and relative asset paths, so it works under a `/<repo-name>/` project URL and survives refreshes.

## Firestore rules and permission tests

The live `firestore.rules` is **deny-all** and must stay that way until the proposed rules are tested and approved.
The proposed rules (Revision 4.4) are in `firestore.rules.proposed`. This project has never deployed them.

The permission tests in `tests/rules/` run **only against the local Firestore emulator** with a `demo-` project ID, so they cannot touch a real Firebase project. They keep their own dependencies, separate from the website's.

Requirements: Node.js 24.12 or newer, and a Java runtime (JDK 25 or newer: firebase-tools 16 refuses older Java) for the emulator.

```bash
npm --prefix tests/rules ci     # once
npm run test:rules              # starts the emulator, runs the tests, stops it
```

`npm test` first copies `firestore.rules.proposed` into `tests/rules/rules-under-test/` (a generated, gitignored copy), because firebase-tools only loads rules from inside the directory that holds its `firebase.json`. The emulator project id is `demo-ffhub`.

The same tests run on GitHub Actions through `.github/workflows/rules-tests.yml` when the rules or tests change. That workflow never deploys anything and needs no secrets.

Admin management is **Console-only**: the proposed rules deny every client write to `admins/{uid}`. The official theme is black and gold (tokens in `src/styles/tokens.css`).

Communication is **applications only**: there is no private messaging, public comment, live chat or announcement feature, and the proposed rules deny any such path. Several listings per user are not capped by the proposed rules, which is **provisional and unapproved**; the per-user listing limit is an unresolved owner decision and no number is assumed.

**Status of the tests (Revision 4.4):** the Revision 4.3 suite (249 tests) was reported passing on GitHub Actions. The corrected Revision 4.4 suite (361 tests) has passed only against a third-party stand-in emulator; it has **not yet run on the official emulator**. See `REVISION-4.4-REPORT.md` and `REVISION-4.4-VERIFICATION-REPORT.md`. Keep `PROFILE_SYNC_ENABLED` and `FAVORITES_SYNC_ENABLED` at `false`.

### Deleting a team or guild (Console only)

Leaders close listings; they never delete them. A deleted ID must never become free, or its old applications and membership records could be taken over. A Super Admin delete from a client must write a tombstone in the same batch. The Firebase Console skips the rules, so there **do this first**:

1. Create `listingTombstones/teams_<listingId>` (or `guilds_<listingId>`) with exactly these five fields: `coll` (`teams` or `guilds`), `listingId`, `deletedBy` (your UID), `deletedAt` (timestamp), `logId` (the ID of the log in step 2).
2. Create `adminLogs/<logId>` with `actorUid` (your UID), `action` (`listing.delete`), `targetPath` (`teams/<listingId>` or `guilds/<listingId>`), `createdAt` (timestamp).
3. Then delete the listing document. Do not delete the tombstone, log, applications or history.

### What a client must do (Revision 4.4)

- Ending a membership is one batch: application to `ended` (with `endedBy`, `endedAt`), a `history/{decidedAt in ms}` record, and removal of the roster entry and membership mirror.
- Adding a member writes the roster entry and the mirror in one batch.
- A substantive guild edit also sets `verified: false` and `rank: null` if they were set.
- Nobody, including a Super Admin, can approve their own submission, application or listing. Another permitted account must do it.
- Publishing or verifying a listing sends `reviewedRevision` (the `updatedAt` the moderator read), a `logId` and the matching `adminLogs` entry.
- Card version IDs are `v1`, `v2`, ... and the snapshot equals the stored card.

Persistent favorites (`src/services/favorites.js`) are switched off by `FAVORITES_SYNC_ENABLED = false`. Do not enable it until the rules are published and the tests pass.

## Project structure

```
src/
  pages/        page renderers
  components/   reusable UI (navbar, footer, cards, toast, auth dialog, ...)
  services/     auth, user profile foundation, content access layer
  firebase/     Firebase configuration and initialization
  styles/       design tokens, base styles, component styles
  utils/        small helpers (DOM, icons, clipboard, formatting)
  data/         navigation and clearly-labeled placeholder data
public/         favicon and 404 page
```

## Status

Phase 1 only. Sections other than Home and Sensitivity Cards are placeholders, and all card and statistics data shown is labeled placeholder data.
