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
The proposed rules are in `firestore.rules.proposed`. They have never been published.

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

**Status of the tests:** written, but not yet run by the author (the emulator could not be downloaded in the authoring environment). Treat results as unknown until `npm run test:rules` or the GitHub workflow prints real output. Also keep `PROFILE_SYNC_ENABLED` and `FAVORITES_SYNC_ENABLED` at `false` until then.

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
