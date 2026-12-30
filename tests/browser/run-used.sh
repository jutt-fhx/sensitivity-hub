export PATH=/home/claude/tool/node_modules/node/bin:$PATH; cd /home/claude/m1
ln -sfn /home/claude/run/node_modules node_modules; ln -sfn /home/claude/run/tests/rules/node_modules tests/rules/node_modules
(cd tests/rules && node scripts/sync-rules.mjs >/dev/null)
echo '{"emulators":{"auth":{"port":9099,"host":"127.0.0.1"},"ui":{"enabled":false}}}' > /tmp/fa/firebase.json
/home/claude/tool/node_modules/.bin/hidane --host 127.0.0.1 --port 8089 >/tmp/hid.log 2>&1 & H=$!; sleep 1
(cd tests/rules && node _load.mjs)
(cd /tmp/fa && exec /home/claude/run/tests/rules/node_modules/.bin/firebase emulators:start --only auth --project demo-ffhub >/tmp/auth.log 2>&1) & A=$!
VITE_USE_EMULATORS=true VITE_FIREBASE_API_KEY=demo-key VITE_FIREBASE_AUTH_DOMAIN=demo-ffhub.firebaseapp.com VITE_FIREBASE_PROJECT_ID=demo-ffhub VITE_FIREBASE_APP_ID=demo-app npx vite --host 127.0.0.1 --port 5173 >/tmp/vite.log 2>&1 & V=$!
sleep 12; grep -m1 -i "ready" /tmp/auth.log
{ echo "Auth: Firebase Auth Emulator (official). Firestore: hidane 0.7.0 stand-in (NOT official)."; timeout 200 python3 tests/browser/flow.py 2>&1; echo exit $?; } | tee test-output/milestone-5/browser.txt | cut -c1-200 | tail -22
kill $H $A $V 2>/dev/null
