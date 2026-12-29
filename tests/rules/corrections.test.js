// Part 4 corrections: direct roster reads, and no acceptance after closure.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import * as fs from 'firebase/firestore';
import * as m from '../../src/services/membership.js';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-ffhub-corrections',
    firestore: { rules: readFileSync(new URL('./rules-under-test/firestore.rules.proposed', import.meta.url), 'utf8') },
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    const admin = (permissions, active = true) => ({ role: 'admin', permissions, active });
    await fs.setDoc(fs.doc(db, 'admins', 'mod'), admin(['moderateTeams', 'moderateGuilds']));
    await fs.setDoc(fs.doc(db, 'admins', 'off'), admin(['moderateTeams', 'moderateGuilds'], false));
    await fs.setDoc(fs.doc(db, 'admins', 'cards'), admin(['manageCards']));
    await fs.setDoc(fs.doc(db, 'admins', 'owner'), { role: 'superAdmin' });
    // Everyone has a public profile: it must make no difference to roster access.
    for (const uid of ['lead', 'p1', 'p2', 'p3', 'other']) await fs.setDoc(fs.doc(db, 'publicProfiles', uid), { nickname: uid });
  });
});
after(() => env.cleanup());

const as = (uid) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const data = async (uid, ...path) => (await fs.getDoc(fs.doc(as(uid), ...path))).data();

async function listing(coll, leader = 'lead') {
  const id = await m.createListing(as(leader), fs, coll, leader, { name: 'Alpha' });
  const seen = { id, ...await data('mod', coll, id) };
  await m.reviewListing(as('mod'), fs, coll, seen, 'mod', 'published');
  return id;
}
async function join(coll, id, uid, leader = 'lead') {
  const appId = await m.apply(as(uid), fs, coll, id, uid);
  await m.decide(as(leader), fs, coll, appId, leader, 'accepted');
  return appId;
}

for (const [coll, apps] of [['teams', 'teamApplications'], ['guilds', 'guildApplications']]) {
  const entry = (db, id, uid) => fs.getDoc(fs.doc(db, coll, id, 'members', uid));

  test(`${coll}: direct roster reads`, async () => {
    const id = await listing(coll);
    const app1 = await join(coll, id, 'p1');
    await join(coll, id, 'p2');
    await join(coll, await listing(coll, 'other'), 'p3', 'other'); // member elsewhere
    for (const who of ['lead', 'mod', 'owner', 'p1', 'p2']) await assertSucceeds(entry(as(who), id, 'p2'));
    for (const who of ['p3', 'other', 'stranger', 'off', 'cards']) await assertFails(entry(as(who), id, 'p2'));
    await assertFails(entry(anon(), id, 'p2'));
    await assertFails(entry(as('stranger'), id, 'nobody')); // cannot probe for absence either
    await assertSucceeds(entry(as('stranger'), id, 'stranger')); // own record, even if absent

    await m.endMembership(as('p1'), fs, coll, app1, 'p1'); // a former member loses access
    await assertFails(entry(as('p1'), id, 'p2'));
    await assertSucceeds(entry(as('p1'), id, 'p1'));
  });

  test(`${coll}: a pending or rejected applicant cannot read the roster`, async () => {
    const id = await listing(coll);
    await join(coll, id, 'p1');
    const appId = await m.apply(as('p2'), fs, coll, id, 'p2');
    await assertFails(entry(as('p2'), id, 'p1'));
    await m.decide(as('lead'), fs, coll, appId, 'lead', 'rejected');
    await assertFails(entry(as('p2'), id, 'p1'));
  });

  test(`${coll}: nobody accepts after closure; cancel, reject and history survive`, async () => {
    const id = await listing(coll);
    const old = await join(coll, id, 'p1');
    await m.endMembership(as('p1'), fs, coll, old, 'p1');
    const a1 = await m.apply(as('p1'), fs, coll, id, 'p1'); // reapplication
    const a2 = await m.apply(as('p2'), fs, coll, id, 'p2');
    await m.closeListing(as('lead'), fs, coll, id);
    for (const who of ['lead', 'mod', 'owner']) await assertFails(m.decide(as(who), fs, coll, a1, who, 'accepted'));
    assert.equal((await data('lead', apps, a1)).status, 'pending');
    assert.equal((await data('lead', coll, id, 'members', 'p1')), undefined);
    await m.cancelApplication(as('p1'), fs, coll, a1);
    await m.decide(as('lead'), fs, coll, a2, 'lead', 'rejected');
    assert.equal((await data('p1', apps, old)).status, 'ended');
    assert.equal((await fs.getDocs(fs.query(fs.collection(as('p1'), apps, old, 'history'), fs.where('applicantUid', '==', 'p1')))).size, 1);
    await assertFails(m.apply(as('p3'), fs, coll, id, 'p3'));
  });

  test(`${coll}: closing and accepting in one batch is refused`, async () => {
    const id = await listing(coll);
    const appId = await m.apply(as('p1'), fs, coll, id, 'p1');
    const db = as('lead');
    const now = fs.serverTimestamp();
    const batch = fs.writeBatch(db);
    batch.update(fs.doc(db, coll, id), { status: 'closed', updatedAt: now });
    batch.update(fs.doc(db, apps, appId), { status: 'accepted', decidedBy: 'lead', decidedAt: now, updatedAt: now });
    batch.set(fs.doc(db, 'users', 'p1', 'notifications', `${apps}_${appId}`),
      { type: 'application.decision', refColl: apps, refId: appId, status: 'accepted', read: false, createdAt: now });
    batch.set(fs.doc(db, coll, id, 'members', 'p1'), { uid: 'p1', role: 'member', joinedAt: now });
    batch.set(fs.doc(db, 'users', 'p1', 'memberships', `${coll}_${id}`), { targetColl: coll, targetId: id, joinedAt: now });
    await assertFails(batch.commit());
  });

  test(`${coll}: a roster entry cannot be added after closure`, async () => {
    const id = await listing(coll);
    const appId = await m.apply(as('p1'), fs, coll, id, 'p1');
    const db = as('lead');
    const now = fs.serverTimestamp();
    const first = fs.writeBatch(db); // accept without writing the roster
    first.update(fs.doc(db, apps, appId), { status: 'accepted', decidedBy: 'lead', decidedAt: now, updatedAt: now });
    first.set(fs.doc(db, 'users', 'p1', 'notifications', `${apps}_${appId}`),
      { type: 'application.decision', refColl: apps, refId: appId, status: 'accepted', read: false, createdAt: now });
    await first.commit();
    await m.closeListing(db, fs, coll, id);
    const late = fs.writeBatch(db);
    late.set(fs.doc(db, coll, id, 'members', 'p1'), { uid: 'p1', role: 'member', joinedAt: fs.serverTimestamp() });
    late.set(fs.doc(db, 'users', 'p1', 'memberships', `${coll}_${id}`), { targetColl: coll, targetId: id, joinedAt: fs.serverTimestamp() });
    await assertFails(late.commit());
  });

  test(`${coll}: accept racing close leaves application and roster consistent`, async () => {
    const id = await listing(coll);
    const appId = await m.apply(as('p1'), fs, coll, id, 'p1');
    const [, accepted] = await Promise.allSettled([
      m.closeListing(as('lead'), fs, coll, id), m.decide(as('lead'), fs, coll, appId, 'lead', 'accepted')]);
    const status = (await data('lead', apps, appId)).status;
    assert.equal(status, accepted.status === 'fulfilled' ? 'accepted' : 'pending');
    assert.equal((await data('lead', coll, id, 'members', 'p1')) !== undefined, status === 'accepted');
    assert.equal((await data('lead', coll, id)).status, 'closed');
  });
}
