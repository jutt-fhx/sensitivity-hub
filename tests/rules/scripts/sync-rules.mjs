// Copies the proposed rules into the emulator project directory.
//
// firebase-tools only accepts a rules file located INSIDE the directory that
// holds firebase.json (tests/rules). The single source of truth stays
// ../../firestore.rules.proposed; this script makes a generated copy at
// tests/rules/rules-under-test/firestore.rules.proposed (gitignored) before
// every `npm test` (npm's "pretest" hook). The copy is read-only data for the
// LOCAL emulator: nothing is deployed and no Firebase project is contacted.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';

const source = new URL('../../../firestore.rules.proposed', import.meta.url);
const targetDir = new URL('../rules-under-test/', import.meta.url);
const target = new URL('firestore.rules.proposed', targetDir);

mkdirSync(targetDir, { recursive: true });
copyFileSync(source, target);

const sha = (u) => createHash('sha256').update(readFileSync(u)).digest('hex');
const a = sha(source);
const b = sha(target);
if (a !== b) {
  console.error('rules copy does not match the source file');
  process.exit(1);
}
console.log(`[rules-sync] source : firestore.rules.proposed (repo root)`);
console.log(`[rules-sync] copy   : tests/rules/rules-under-test/firestore.rules.proposed`);
console.log(`[rules-sync] sha256 : ${a}`);
