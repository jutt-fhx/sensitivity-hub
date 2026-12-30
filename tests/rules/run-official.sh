#!/usr/bin/env bash
# Runs every rules/service test on the OFFICIAL Firebase Firestore Emulator and
# keeps a log with versions. Needs Node >=24.12, Java 25+, internet access for the
# first emulator download. Uses a demo- project: never touches live data.
#   cd tests/rules && npm ci && bash run-official.sh
set -o pipefail
cd "$(dirname "$0")"
LOG=official-emulator.log
{
  echo "Official Firebase Firestore Emulator run, $(date -u +%FT%TZ)"
  echo "Node $(node -v)"; java -version 2>&1 | grep -i version
  echo "firebase-tools $(npx firebase --version)"
  rm -f firestore-debug.log
  npm test
  code=$?
  echo "Emulator files: $(ls ~/.cache/firebase/emulators 2>/dev/null | grep -i firestore | tr '\n' ' ')"
  echo "--- possible rule-read-limit messages (empty means none found) ---"
  grep -iE "too many|maximum of [0-9]+|exceeded" firestore-debug.log | sort | uniq -c
  echo "EXIT $code"
  exit $code
} 2>&1 | tee "$LOG"
