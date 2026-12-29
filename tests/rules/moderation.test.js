import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import * as fs from 'firebase/firestore';
import * as m from '../../src/services/membership.js';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-ffhub-moderation',
    firestore: { rules: readFileSync(new URL('./rules-under-test/firestore.rules.proposed', import.meta.url), 'utf8') },
  });
});
const admin = (permissions, active = true) => ({ role: 'admin', permissions, active });
const seed = (fn) => env.withSecurityRulesDisabled((c) => fn(c.firestore()));
beforeEach(async () => {
  await env.clearFirestore();
  await seed(async (db) => {
    await fs.setDoc(fs.doc(db, 'admins', 'mod'), admin(['moderateTeams', 'moderateGuilds']));
    await fs.setDoc(fs.doc(db, 'admins', 'mod2'), admin(['moderateTeams', 'moderateGuilds']));
    await fs.setDoc(fs.doc(db, 'admins', 'off'), admin(['moderateTeams', 'moderateGuilds'], false));
    await fs.setDoc(fs.doc(db, 'admins', 'cards'), admin(['manageCards']));
    await fs.setDoc(fs.doc(db, 'admins', 'owner'), { role: 'superAdmin' });
  });
});
after(() => env.cleanup());

const as = (uid) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const read = async (db, ...path) => {
  const d = await fs.getDoc(fs.doc(db, ...path));
  return d.exists() ? { id: d.id, ...d.data() } : null;
};
const publicList = (db, coll) => fs.getDocs(fs.query(fs.collection(db, coll), fs.where('status', '==', 'published')));
const notes = async (uid) => (await fs.getDocs(fs.collection(as(uid), 'users', uid, 'notifications'))).docs.map((d) => ({ id: d.id, ...d.data() }));
const decide = async (who, coll, id, decision, seen) =>
  m.reviewListing(as(who), fs, coll, seen ?? await read(as(who), coll, id), who, decision);
const create = (coll, uid = 'lead') => m.createListing(as(uid), fs, coll, uid, { name: 'Alpha' });

for (const coll of ['teams', 'guilds']) {
  test(`${coll}: only permitted moderators publish or reject, and never their own`, async () => {
    const id = await create(coll);
    const seen = await read(as('mod'), coll, id);
    for (const who of ['lead', 'p1', 'off', 'cards']) {
      await assertFails(m.reviewListing(as(who), fs, coll, seen, who, 'published'));
    }
    for (const who of ['mod', 'owner']) {
      const own = await create(coll, who);
      await assertFails(decide(who, coll, own, 'published'));
      await assertFails(decide(who, coll, own, 'rejected'));
    }
    assert.equal((await publicList(anon(), coll)).size, 0);
    await assertFails(read(anon(), coll, id));
    await decide('mod', coll, id, 'published');
    assert.equal((await publicList(anon(), coll)).size, 1);
  });

  test(`${coll}: decisions are recorded, immutable and private`, async () => {
    const id = await create(coll);
    await decide('mod', coll, id, 'rejected');
    assert.equal((await publicList(anon(), coll)).size, 0);
    await m.editListing(as('lead'), fs, coll, id, { name: 'Alpha Two' });
    await decide('owner', coll, id, 'published');
    const history = (await fs.getDocs(fs.collection(as('lead'), coll, id, 'reviews'))).docs.map((d) => d.data());
    assert.deepEqual(history.map((r) => [r.decision, r.reviewedBy, r.snapshot.name]).sort(),
      [['published', 'owner', 'Alpha Two'], ['rejected', 'mod', 'Alpha']]);
    const ref = fs.doc(as('owner'), coll, id, 'reviews', (await read(as('mod'), coll, id)).logId);
    await assertFails(fs.updateDoc(ref, { decision: 'rejected' }));
    await assertFails(fs.deleteDoc(ref));
    await assertFails(fs.getDocs(fs.collection(as('p1'), coll, id, 'reviews')));
    await assertFails(fs.setDoc(fs.doc(as('mod'), coll, id, 'reviews', 'forged'),
      { decision: 'published', reviewedBy: 'mod', reviewedAt: fs.serverTimestamp(), snapshot: {} }));
  });

  test(`${coll}: a decision without its history record is refused`, async () => {
    const id = await create(coll);
    const seen = await read(as('mod'), coll, id);
    const db = as('mod');
    const batch = fs.writeBatch(db);
    const now = fs.serverTimestamp();
    batch.update(fs.doc(db, coll, id), { status: 'published', reviewedBy: 'mod', reviewedAt: now, updatedAt: now, reviewedRevision: seen.updatedAt, logId: 'x1' });
    batch.set(fs.doc(db, 'adminLogs', 'x1'), { actorUid: 'mod', action: 'listing.moderate', targetPath: `${coll}/${id}`, createdAt: now });
    await assertFails(batch.commit());
  });

  test(`${coll}: stale and simultaneous decisions cannot override each other`, async () => {
    const id = await create(coll);
    const stale = await read(as('mod'), coll, id);
    await m.editListing(as('lead'), fs, coll, id, { name: 'Changed after reading' });
    await assertFails(decide('mod', coll, id, 'published', stale));
    await assertFails(decide('mod', coll, id, 'rejected', stale));
    const seen = await read(as('mod'), coll, id);
    const results = await Promise.allSettled([decide('mod', coll, id, 'published', seen), decide('mod2', coll, id, 'rejected', seen)]);
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal((await fs.getDocs(fs.collection(as('mod'), coll, id, 'reviews'))).size, 1);
  });

  test(`${coll}: saving unchanged content keeps a listing published`, async () => {
    const id = await create(coll);
    await decide('mod', coll, id, 'published');
    assert.equal(await m.editListing(as('lead'), fs, coll, id, { name: 'Alpha', playstyle: '', description: '' }), false);
    assert.equal((await read(as('lead'), coll, id)).status, 'published');
  });

  test(`${coll}: member list, notifications and closure`, async () => {
    const apps = coll === 'teams' ? 'teamApplications' : 'guildApplications';
    const id = await create(coll);
    await decide('mod', coll, id, 'published');
    const members = (uid) => fs.getDocs(fs.collection(as(uid), coll, id, 'members'));

    const a1 = await m.apply(as('p1'), fs, coll, id, 'p1');
    const a2 = await m.apply(as('p2'), fs, coll, id, 'p2');
    await m.apply(as('p3'), fs, coll, id, 'p3');
    assert.equal((await notes('lead')).filter((n) => n.type === 'application.received').length, 3);
    await assertFails(members('p1'));
    await m.decide(as('lead'), fs, coll, a1, 'lead', 'accepted');
    await m.decide(as('lead'), fs, coll, a2, 'lead', 'accepted');
    assert.equal((await members('p1')).size, 2); // ordinary member sees the roster
    await assertFails(members('p3'));
    await assertFails(members('stranger'));

    await m.endMembership(as('p1'), fs, coll, a1, 'p1'); // leaves
    await assertFails(members('p1'));
    assert.ok((await notes('lead')).some((n) => n.type === 'membership.ended' && n.status === 'left'));
    await m.endMembership(as('lead'), fs, coll, a2, 'lead'); // removes
    assert.ok((await notes('p2')).some((n) => n.type === 'membership.ended' && n.status === 'removed'));

    const a4 = await m.apply(as('p2'), fs, coll, id, 'p2'); // reapplies, then joins
    await m.decide(as('lead'), fs, coll, a4, 'lead', 'accepted');
    assert.equal(await m.closeListing(as('lead'), fs, coll, id), 0);
    for (const uid of ['p2', 'p3']) assert.ok((await notes(uid)).some((n) => n.type === 'listing.closed'), uid);
    assert.ok(!(await notes('p1')).some((n) => n.type === 'listing.closed'));
    assert.equal((await read(as('p2'), coll, id)).status, 'closed'); // member keeps sight of it
    await assertFails(read(as('p1'), coll, id));
    assert.equal((await publicList(anon(), coll)).size, 0);

    const [own] = await notes('p2');
    await fs.updateDoc(fs.doc(as('p2'), 'users', 'p2', 'notifications', own.id), { read: true });
    await fs.updateDoc(fs.doc(as('p2'), 'users', 'p2', 'notifications', own.id), { read: false });
    assert.ok(apps);
  });

  test(`${coll}: the new notification types cannot be forged`, async () => {
    const apps = coll === 'teams' ? 'teamApplications' : 'guildApplications';
    const id = await create(coll);
    await decide('mod', coll, id, 'published');
    const appId = await m.apply(as('p1'), fs, coll, id, 'p1');
    const send = (from, to, nid, type, refColl, refId, status) => fs.setDoc(fs.doc(as(from), 'users', to, 'notifications', nid),
      { type, refColl, refId, status, read: false, createdAt: fs.serverTimestamp() });
    // received: not after the fact, not to someone else
    await assertFails(send('p1', 'p2', `${apps}_${appId}_received`, 'application.received', apps, appId, 'pending'));
    await assertFails(send('p2', 'lead', `${apps}_${appId}_received`, 'application.received', apps, appId, 'pending'));
    // ended: nothing ended
    await assertFails(send('lead', 'p1', `${apps}_${appId}_ended`, 'membership.ended', apps, appId, 'removed'));
    await assertFails(send('p1', 'lead', `${apps}_${appId}_ended`, 'membership.ended', apps, appId, 'left'));
    // closed: listing open
    const stamp = (await read(as('lead'), coll, id)).updatedAt.toMillis();
    await assertFails(send('lead', 'p1', `${coll}_${id}_closed_${stamp}`, 'listing.closed', coll, id, 'closed'));
    await m.closeListing(as('lead'), fs, coll, id);
    const at = (await read(as('lead'), coll, id)).updatedAt.toMillis();
    const nid = `${coll}_${id}_closed_${at}`;
    await assertFails(send('lead', 'stranger', nid, 'listing.closed', coll, id, 'closed'));
    await assertFails(send('p2', 'p1', nid, 'listing.closed', coll, id, 'closed'));
    await assertFails(send('lead', 'p1', `${nid}x`, 'listing.closed', coll, id, 'closed'));
  });
}
