import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import * as fs from 'firebase/firestore';
import { saveCard } from '../../src/services/cardAdmin.js';
import { loadProfile, saveProfile } from '../../src/services/publicProfile.js';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-ffhub-cards', // separate from rules.test.js, which runs in parallel
    firestore: { rules: readFileSync(new URL('./rules-under-test/firestore.rules.proposed', import.meta.url), 'utf8') },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled((c) => fs.setDoc(fs.doc(c.firestore(), 'admins/staff'),
    { role: 'admin', permissions: ['manageCards'], active: true }));
});
after(() => env.cleanup());

const card = (over = {}) => ({
  brandId: 'samsung', brand: 'Samsung', model: 'Galaxy A15', ram: '8 GB', androidVersion: '14',
  sensitivity: { general: 90, redDot: 85, scope2x: 80, scope4x: 75, sniper: 70, freeLook: 60 },
  verified: false, status: 'published', ...over,
});

test('same identity updates one card and adds a version', async () => {
  const db = env.authenticatedContext('staff').firestore();
  const first = await saveCard(db, fs, card(), 'staff');
  const second = await saveCard(db, fs, card({ model: 'galaxy a15', dpi: 500 }), 'staff');
  assert.deepEqual([first.version, first.created, second.version, second.created], [1, true, 2, false]);
  assert.equal(second.id, first.id);
  const all = await fs.getDocs(fs.query(fs.collection(db, 'sensitivityCards'), fs.where('brandId', '==', 'samsung')));
  assert.equal(all.size, 1);
});

test('a user without manageCards cannot save', async () => {
  const db = env.authenticatedContext('someone').firestore();
  await assertFails(saveCard(db, fs, card(), 'someone'));
});

const staff = () => env.authenticatedContext('staff').firestore();
const read = async (path) => (await fs.getDoc(fs.doc(staff(), path))).data();

test('a differently formatted stored brandId is still found', async () => {
  await env.withSecurityRulesDisabled((c) => fs.setDoc(fs.doc(c.firestore(), 'sensitivityCards/legacy'),
    { ...card({ brandId: 'One-Plus', model: 'Nord' }), createdAt: new Date(), createdBy: 'staff', updatedAt: new Date(), updatedBy: 'staff' }));
  const saved = await saveCard(staff(), fs, card({ brandId: ' one plus ', model: 'nord' }), 'staff');
  assert.deepEqual([saved.id, saved.created], ['legacy', false]);
  assert.equal((await read('sensitivityCards/legacy')).brandId, 'oneplus');
});

test('concurrent saves make one card with every version kept', async () => {
  const results = await Promise.all([1, 2, 3].map((dpi) => saveCard(staff(), fs, card({ model: 'Race', dpi }), 'staff')));
  assert.equal(new Set(results.map((r) => r.id)).size, 1);
  assert.deepEqual(results.map((r) => r.version).sort(), [1, 2, 3]);
  for (const r of results) assert.ok(await read(`sensitivityCards/${r.id}/versions/v${r.version}`));
});

test('editing identity keeps history and cannot collide or overwrite', async () => {
  const a = await saveCard(staff(), fs, card({ model: 'Old', dpi: 100 }), 'staff');
  const b = await saveCard(staff(), fs, card({ model: 'Other' }), 'staff');
  await assert.rejects(saveCard(staff(), fs, card({ model: 'Old' }), 'staff', b.id), /already has this identity/);
  const renamed = await saveCard(staff(), fs, card({ model: 'New' }), 'staff', a.id);
  assert.deepEqual([renamed.id, renamed.version], [a.id, 2]);
  const again = await saveCard(staff(), fs, card({ model: 'Old' }), 'staff');
  assert.notEqual(again.id, a.id);
  assert.equal((await read(`sensitivityCards/${a.id}`)).model, 'New');
  assert.equal((await read(`sensitivityCards/${a.id}/versions/v1`)).snapshot.model, 'Old');
});

test('a player edits only their own public profile', async () => {
  const db = env.authenticatedContext('player').firestore();
  await saveProfile(db, fs, 'player', { nickname: 'One', introduction: 'Hi' });
  const first = await loadProfile(db, fs, 'player');
  await saveProfile(db, fs, 'player', { nickname: 'Two' });
  const second = await loadProfile(db, fs, 'player');
  assert.equal(second.nickname, 'Two');
  assert.equal(second.introduction, undefined);
  assert.ok(second.createdAt.isEqual(first.createdAt));
  await assertFails(saveProfile(staff(), fs, 'player', { nickname: 'Taken over' }));
});
