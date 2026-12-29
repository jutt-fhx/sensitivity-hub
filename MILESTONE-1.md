# Milestone 1: public browsing (not launched, not independently reviewed)

Done in code: Home and Sensitivity Cards read published cards; 10 sections list published documents. While the database is unavailable (deny-all), the site keeps its placeholders and empty states.

Tested: 4 unit tests on data mapping, and the production build. NOT tested: any Firestore read, any page in a browser.

Assumption to confirm: curated entries show `title` (or `name`) and an optional `description`.

Remaining: sign-in verification and profiles; favorites; applications and listing forms; tournaments, registration, brackets; search, notifications, badges, rankings, custom homepage; card version history and duplicate detection (needs identity rule); admin dashboard, CSV, backup/restore; detail pages, images, paging; end-to-end testing.

Launch prerequisites: owner authorization to publish rules; GitHub secrets and Firebase sign-in providers and authorized domain confirmed; owner/admin documents created in Console; real content; approval to push to main (every push deploys).

Next developer: run `npm ci && npm test && npm run build`. Rules, workflows and both sync flags are unchanged.
