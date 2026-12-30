#!/bin/sh
# Run from the project root after `npm ci` and `npm ci --prefix tests/rules`.
# Needs Python playwright with Chromium. Firestore emulator: hidane if HIDANE is
# set to its binary (third-party stand-in, NOT official).
set -e
B=$PWD/tests/rules/node_modules/.bin
T=$(mktemp -d)
echo '{"emulators":{"auth":{"port":9099,"host":"127.0.0.1"},"ui":{"enabled":false}}}' > "$T/firebase.json"
node tests/rules/scripts/sync-rules.mjs >/dev/null
"$HIDANE" --host 127.0.0.1 --port 8089 >"$T/firestore.log" 2>&1 & H=$!
(cd "$T" && exec "$B/firebase" emulators:start --only auth --project demo-ffhub >"$T/auth.log" 2>&1) & A=$!
VITE_USE_EMULATORS=true VITE_FIREBASE_API_KEY=demo-key VITE_FIREBASE_AUTH_DOMAIN=demo-ffhub.firebaseapp.com \
VITE_FIREBASE_PROJECT_ID=demo-ffhub VITE_FIREBASE_APP_ID=demo-app npx vite --host 127.0.0.1 --port 5173 --strictPort >"$T/vite.log" 2>&1 & V=$!
trap 'kill $H $A $V 2>/dev/null || true' EXIT
sleep 12
# Load the PROPOSED rules into the local emulator only.
node -e 'const fs=require("fs");fetch("http://127.0.0.1:8089/emulator/v1/projects/demo-ffhub:securityRules",{method:"PUT",body:JSON.stringify({rules:{files:[{content:fs.readFileSync("firestore.rules.proposed","utf8")}]}})}).then(async r=>{if(!r.ok){console.error(await r.text());process.exit(1)}console.log("proposed rules loaded into local emulator")})'
echo "Auth: Firebase Auth Emulator (official). Firestore: hidane stand-in (NOT official)."
timeout 500 python3 tests/browser/part4.py
grep -ci "error" "$T/firestore.log" || true
