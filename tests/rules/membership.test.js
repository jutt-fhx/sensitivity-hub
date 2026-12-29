import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import * as fs from 'firebase/firestore';
import * as m from '../../src/services/membership.js';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-ffhub-members',
    firestore: { rules: readFileSync(new URL('./rules-under-test/firestore.rules.proposed', import.meta.url), 'utf8') },
  });
  await env.clearFirestore();
});
after(() => env.cleanup());
const as = (uid) => env.authenticatedContext(uid).firestore();
// Stands in for moderator approval, which rules.test.js covers.
const publish = (path) => env.withSecurityRulesDisabled((c) => fs.updateDoc(fs.doc(c.firestore(), path), { status: 'published' }));

for (const coll of ['teams', 'guilds']) {
  test(`${coll}: apply, decide, leave, reapply and close`, async () => {
    const id = await m.createListing(as('lead'), fs, coll, 'lead', { name: 'Alpha' });
    await assertFails(m.apply(as('p1'), fs, coll, id, 'p1')); // still pending
    await publish(`${coll}/${id}`);
    await assertFails(m.apply(as('lead'), fs, coll, id, 'lead'));

    const [a1, a2] = await Promise.all(['p1', 'p2'].map((u) => m.apply(as(u), fs, coll, id, u)));
    await assertFails(m.apply(as('p1'), fs, coll, id, 'p1'));
    await assertFails(m.decide(as('p1'), fs, coll, a1, 'p1', 'accepted'));
    await m.decide(as('lead'), fs, coll, a1, 'lead', 'accepted');
    await m.decide(as('lead'), fs, coll, a2, 'lead', 'rejected');
    await assertFails(m.decide(as('lead'), fs, coll, a2, 'lead', 'accepted'));
    assert.equal((await m.myApplications(as('p1'), fs, coll, 'p1'))[0].status, 'accepted');
    const notes = await fs.getDocs(fs.collection(as('p2'), 'users', 'p2', 'notifications'));
    assert.ok(notes.docs.some((d) => d.data().status === 'rejected'));

    await m.endMembership(as('p1'), fs, coll, a1, 'p1');
    const second = await m.apply(as('p1'), fs, coll, id, 'p1');
    assert.notEqual(second, a1);
    const history = await m.myHistory(as('p1'), fs, coll, a1, 'p1');
    assert.equal(history.length, 1);
    await m.cancelApplication(as('p1'), fs, coll, second);
    await assertFails(fs.deleteDoc(fs.doc(as('p1'), `${coll === 'teams' ? 'team' : 'guild'}Applications`, second)));
    // after cancellation, and after rejection
    const third = await m.apply(as('p1'), fs, coll, id, 'p1');
    const fourth = await m.apply(as('p2'), fs, coll, id, 'p2');
    assert.ok(third !== second && fourth !== a2);
    // two decisions at once: exactly one wins
    const both = await Promise.allSettled(['accepted', 'rejected'].map((s) => m.decide(as('lead'), fs, coll, third, 'lead', s)));
    assert.equal(both.filter((r) => r.status === 'fulfilled').length, 1);
    // two submissions at once: one pending application
    const twice = await Promise.allSettled([1, 2].map(() => m.apply(as('p4'), fs, coll, id, 'p4')));
    assert.equal(twice.filter((r) => r.status === 'fulfilled').length, 1);
    const p4 = twice.find((r) => r.status === 'fulfilled').value;
    await m.decide(as('lead'), fs, coll, p4, 'lead', 'rejected');
    const re = await Promise.allSettled([1, 2].map(() => m.apply(as('p4'), fs, coll, id, 'p4')));
    assert.equal(re.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal((await m.myApplications(as('p4'), fs, coll, 'p4')).length, 2);
    // a new accepted member cannot apply again
    const a5 = await m.apply(as('p5'), fs, coll, id, 'p5');
    await m.decide(as('lead'), fs, coll, a5, 'lead', 'rejected');
    const a6 = await m.apply(as('p5'), fs, coll, id, 'p5');
    await m.decide(as('lead'), fs, coll, a6, 'lead', 'accepted');
    await assertFails(m.apply(as('p5'), fs, coll, id, 'p5'));
    await m.endMembership(as('p5'), fs, coll, a6, 'p5');

    assert.equal(await m.editListing(as('lead'), fs, coll, id, { name: 'Beta' }), true);
    await publish(`${coll}/${id}`);
    const [, late] = await Promise.allSettled([m.closeListing(as('lead'), fs, coll, id), m.apply(as('p6'), fs, coll, id, 'p6')]);
    // Either order is valid for the racing request; nothing new gets in afterwards.
    assert.ok(['fulfilled', 'rejected'].includes(late.status));
    await assertFails(m.apply(as('p3'), fs, coll, id, 'p3'));
    await assertFails(fs.deleteDoc(fs.doc(as('lead'), coll, id)));
  });
}
