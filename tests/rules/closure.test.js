// Owner policy: closure is permanent, and a player without a public profile is
// named exactly 'Player'.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import * as fs from 'firebase/firestore';
import * as m from '../../src/services/membership.js';
import { playerName } from '../../src/services/publicProfile.js';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-ffhub-closure',
    firestore: { rules: readFileSync(new URL('./rules-under-test/firestore.rules.proposed', import.meta.url), 'utf8') },
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  await seed(async (db) => {
    await fs.setDoc(fs.doc(db, 'admins', 'mod'), { role: 'admin', permissions: ['moderateTeams', 'moderateGuilds'], active: true });
    await fs.setDoc(fs.doc(db, 'admins', 'owner'), { role: 'superAdmin' });
  });
});
after(() => env.cleanup());

const seed = (fn) => env.withSecurityRulesDisabled((c) => fn(c.firestore()));
const as = (uid) => env.authenticatedContext(uid).firestore();
const stored = async (coll, id) => {
  let value;
  await seed(async (db) => { value = (await fs.getDoc(fs.doc(db, coll, id))).data(); });
  return value;
};
const now = () => fs.serverTimestamp();

async function closedListing(coll, from) {
  const id = await m.createListing(as('lead'), fs, coll, 'lead', { name: 'Alpha' });
  if (from !== 'pending') {
    const seen = { id, ...await stored(coll, id) };
    await m.reviewListing(as('mod'), fs, coll, seen, 'mod', from);
  }
  await m.closeListing(as('lead'), fs, coll, id);
  return id;
}

// A moderation write as complete as the rules could ask for.
function moderate(who, coll, id, status, seen, log = `log-${who}-${status}`) {
  const db = as(who);
  const b = fs.writeBatch(db);
  b.update(fs.doc(db, coll, id), { status, reviewedBy: who, reviewedAt: now(), updatedAt: now(), reviewedRevision: seen.updatedAt, logId: log });
  b.set(fs.doc(db, 'adminLogs', log), { actorUid: who, action: 'listing.moderate', targetPath: `${coll}/${id}`, createdAt: now() });
  b.set(fs.doc(db, coll, id, 'reviews', log), { decision: status, reviewedBy: who, reviewedAt: now(), snapshot: seen });
  return b.commit();
}

for (const coll of ['teams', 'guilds']) {
  for (const from of ['pending', 'published', 'rejected']) {
    test(`${coll} closed while ${from}: nobody can write it again`, async () => {
      const id = await closedListing(coll, from);
      const before = await stored(coll, id);
      const ref = (who) => fs.doc(as(who), coll, id);
      for (const status of ['pending', 'published', 'rejected']) {
        await assertFails(fs.updateDoc(ref('lead'), { status, updatedAt: now() }));
        await assertFails(fs.updateDoc(ref('lead'), { status, name: 'Back', updatedAt: now() }));
        for (const who of ['mod', 'owner']) {
          await assertFails(fs.updateDoc(ref(who), { status, updatedAt: now() }));
          await assertFails(moderate(who, coll, id, status, before));
        }
      }
      // Not even edits that keep it closed.
      for (const patch of [{ name: 'Edited' }, { recruitmentOpen: false }, { status: 'closed' }]) {
        await assertFails(fs.updateDoc(ref('lead'), { ...patch, updatedAt: now() }));
      }
      await assertFails(moderate('owner', coll, id, 'closed', before));
      // Whole-document overwrite, merge, delete, and delete-then-recreate.
      const fresh = { name: 'Again', leaderUid: 'lead', recruitmentOpen: true, status: 'pending', createdAt: now(), updatedAt: now() };
      await assertFails(fs.setDoc(ref('lead'), fresh));
      await assertFails(fs.setDoc(ref('lead'), { status: 'pending', updatedAt: now() }, { merge: true }));
      for (const who of ['lead', 'mod', 'owner']) await assertFails(fs.deleteDoc(ref(who)));
      const db = as('owner');
      const purge = fs.writeBatch(db);
      purge.delete(fs.doc(db, coll, id));
      purge.set(fs.doc(db, 'listingTombstones', `${coll}_${id}`), { coll, listingId: id, deletedBy: 'owner', deletedAt: now(), logId: 'purge' });
      purge.set(fs.doc(db, 'adminLogs', 'purge'), { actorUid: 'owner', action: 'listing.delete', targetPath: `${coll}/${id}`, createdAt: now() });
      await assertFails(purge.commit());
      assert.deepEqual(await stored(coll, id), before); // the record is untouched
    });
  }

  test(`${coll}: a transaction cannot reopen either, and close racing a decision stays closed`, async () => {
    const id = await closedListing(coll, 'published');
    const db = as('lead');
    await assertFails(fs.runTransaction(db, async (t) => {
      await t.get(fs.doc(db, coll, id));
      t.update(fs.doc(db, coll, id), { status: 'pending', updatedAt: now() });
    }));
    const other = await m.createListing(as('lead'), fs, coll, 'lead', { name: 'Race' });
    const seen = await stored(coll, other);
    await Promise.allSettled([m.closeListing(as('lead'), fs, coll, other), moderate('mod', coll, other, 'published', seen)]);
    assert.equal((await stored(coll, other)).status, 'closed');
  });
}

test('player names: missing, private and public profiles, and opting out', async () => {
  const uid = 'abc123XYZ789';
  const name = (viewer = 'viewer') => playerName(as(viewer), fs, uid);
  assert.equal(await name(), 'Player'); // no profile of any kind
  await seed((db) => fs.setDoc(fs.doc(db, 'users', uid), { displayName: 'Secret Name' }));
  assert.equal(await name(), 'Player'); // private account profile only
  await assertFails(fs.getDoc(fs.doc(as('viewer'), 'users', uid)));
  await seed((db) => fs.setDoc(fs.doc(db, 'publicProfiles', uid), { nickname: 'Sniper' }));
  assert.equal(await name(), 'Sniper');
  assert.equal(await playerName(env.unauthenticatedContext().firestore(), fs, uid), 'Sniper');
  await fs.deleteDoc(fs.doc(as(uid), 'publicProfiles', uid)); // opts out
  assert.equal(await name(), 'Player');
});
