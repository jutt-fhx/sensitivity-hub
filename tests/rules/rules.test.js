// Firestore security rules tests (revision 3).
//
// Runs ONLY against the local Firestore emulator with a demo- project ID, so it
// can never read or write a real Firebase project. Run with `npm test` from this
// folder (see README.md). The rules under test are ../../firestore.rules.proposed (copied to rules-under-test/ by `npm test`).
//
// ADMIN MANAGEMENT IS CONSOLE-ONLY: every client write to admins/{uid} must be
// denied. Tests that need a changed admin document simulate a Console edit.
//
// STATUS: written but NOT YET RUN by the author (the emulator could not be
// downloaded in the authoring environment). Treat every test as unverified until
// `npm test` prints real results on a machine or CI runner that can run it.
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

// The emulator project (tests/rules) may only load rules from inside its own
// directory, so `npm test` first copies ../../firestore.rules.proposed to
// rules-under-test/ (see scripts/sync-rules.mjs). Tests and emulator read that copy.
const RULES = readFileSync(new URL('./rules-under-test/firestore.rules.proposed', import.meta.url), 'utf8');

// ---------- identities ----------
const ALICE = 'alice'; // ordinary user, has a private and a public profile
const BOB = 'bob'; // leader of teamPub / guildPub
const CAROL = 'carol'; // ordinary user with no documents
const DAVE = 'dave'; // blocked user
const ERIN = 'erin'; // leader of teamOther; has an explicit unblocked record
const SUPER = 'superS'; // the original Super Admin (Console-created)
const SUPER2 = 'superT'; // a second Console-created superAdmin document
const ADM_CARDS = 'admCards'; // manageCards
const ADM_CONTENT = 'admContent'; // manageContent
const ADM_TEAMS = 'admTeams'; // moderateTeams + moderateProfiles
const ADM_GUILDS = 'admGuilds'; // moderateGuilds
const ADM_BLOCK = 'admBlock'; // blockUsers + handleReports + viewUsers
const ADM_REVIEW = 'admReview'; // reviewCardSubmissions
const ADM_MISC = 'admMisc'; // manageTournaments + manageEvents + manageSettings + manageBadges
const ADM_OFF = 'admOff'; // permissions granted but active == false
const ADM_NONE = 'admNone'; // active, no permissions
const ADM_ALL = 'admAll'; // every permission, still only an 'admin'

const PERMISSIONS = [
  'manageCards', 'reviewCardSubmissions', 'manageContent', 'manageEvents',
  'manageTournaments', 'moderateTeams', 'moderateGuilds', 'moderateProfiles',
  'handleReports', 'blockUsers', 'manageBadges', 'manageSettings', 'viewUsers',
];

let env;

const dbOf = (uid) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const ok = (p) => assertSucceeds(p);
const no = (p) => assertFails(p);
const T = () => serverTimestamp();

// ---------- document factories ----------
const adminSeed = (permissions, active = true) => ({
  role: 'admin', permissions, active,
  createdAt: new Date(), createdBy: SUPER, updatedAt: new Date(), updatedBy: SUPER, logId: 'seedlog',
});

const newAdmin = (permissions, over = {}) => ({
  role: 'admin', permissions, active: true,
  createdAt: T(), createdBy: SUPER, updatedAt: T(), updatedBy: SUPER, ...over,
});

const userDoc = (over = {}, t = T()) => ({ displayName: 'Alice', photoURL: 'https://example.com/a.png', createdAt: t, updatedAt: t, ...over });
const publicDoc = (over = {}, t = T()) => ({ nickname: 'Carol', createdAt: t, updatedAt: t, ...over });
const scores = (over = {}) => ({ general: 90, redDot: 85, scope2x: 80, scope4x: 75, sniper: 70, freeLook: 60, ...over });

const cardDoc = (uid, over = {}, t = T()) => ({
  brandId: 'samsung', brand: 'Samsung', model: 'Galaxy Test', ram: '8 GB', androidVersion: '14',
  sensitivity: scores(), verified: true, featured: false, status: 'published',
  createdAt: t, updatedAt: t, createdBy: uid, updatedBy: uid, ...over,
});

const curatedDoc = (uid, over = {}, t = T()) => ({
  title: 'Sample', status: 'published', createdAt: t, updatedAt: t, createdBy: uid, updatedBy: uid, ...over,
});

const teamDoc = (leader, over = {}, t = T()) => ({
  name: 'Alpha', leaderUid: leader, recruitmentOpen: true, status: 'pending', createdAt: t, updatedAt: t, ...over,
});

const guildDoc = (leader, over = {}, t = T()) => ({
  name: 'Guild One', leaderUid: leader, recruitmentOpen: true, status: 'pending', createdAt: t, updatedAt: t, ...over,
});

const appDoc = (applicant, target, over = {}) => ({
  applicantUid: applicant, targetId: target, status: 'pending', submittedAt: T(), updatedAt: T(), ...over,
});

const submissionDoc = (uid, over = {}) => ({
  applicantUid: uid, brand: 'Xiaomi', model: 'Redmi Test', sensitivity: scores(),
  status: 'pending', submittedAt: T(), updatedAt: T(), ...over,
});

const reportDoc = (uid, over = {}) => ({
  reporterUid: uid, targetType: 'team', targetId: 'teamPub', reasonCode: 'spam', status: 'open', createdAt: T(), ...over,
});

// ---------- seed (rules disabled) ----------
async function seed() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const now = new Date();
    const put = (path, data) => setDoc(doc(db, ...path.split('/')), data);

    await put(`admins/${SUPER}`, { role: 'superAdmin', createdAt: now });
    await put(`admins/${SUPER2}`, { role: 'superAdmin', createdAt: now });
    await put(`admins/${ADM_CARDS}`, adminSeed(['manageCards']));
    await put(`admins/${ADM_CONTENT}`, adminSeed(['manageContent']));
    await put(`admins/${ADM_TEAMS}`, adminSeed(['moderateTeams', 'moderateProfiles']));
    await put(`admins/${ADM_GUILDS}`, adminSeed(['moderateGuilds']));
    await put(`admins/${ADM_BLOCK}`, adminSeed(['blockUsers', 'handleReports', 'viewUsers']));
    await put(`admins/${ADM_REVIEW}`, adminSeed(['reviewCardSubmissions']));
    await put(`admins/${ADM_MISC}`, adminSeed(['manageTournaments', 'manageEvents', 'manageSettings', 'manageBadges']));
    await put(`admins/${ADM_OFF}`, adminSeed(['manageCards', 'manageContent'], false));
    await put(`admins/${ADM_NONE}`, adminSeed([]));
    await put(`admins/${ADM_ALL}`, adminSeed(PERMISSIONS));

    await put(`userBlocks/${DAVE}`, { blocked: true, updatedAt: now, updatedBy: SUPER, logId: 'seedlog' });
    await put(`userBlocks/${ERIN}`, { blocked: false, updatedAt: now, updatedBy: SUPER, logId: 'seedlog' });

    await put(`users/${ALICE}`, userDoc({}, now));
    await put(`users/${ALICE}/favorites/cardPub`, { cardId: 'cardPub', createdAt: now });
    await put(`publicProfiles/${ALICE}`, publicDoc({ nickname: 'Alice' }, now));

    await put('sensitivityCards/cardPub', cardDoc(ADM_CARDS, {}, now));
    await put('sensitivityCards/cardPub2', cardDoc(ADM_CARDS, { model: 'Second' }, now));
    await put('sensitivityCards/cardDraft', cardDoc(ADM_CARDS, { status: 'draft' }, now));

    await put('news/newsPub', curatedDoc(ADM_CONTENT, {}, now));
    await put('news/newsDraft', curatedDoc(ADM_CONTENT, { status: 'draft' }, now));
    await put('tournaments/tourPub', curatedDoc(ADM_MISC, { registrationOpen: true }, now));
    await put('tournaments/tourClosed', curatedDoc(ADM_MISC, { registrationOpen: false }, now));
    await put('tournaments/tourDraft', curatedDoc(ADM_MISC, { status: 'draft', registrationOpen: true }, now));
    await put('tournaments/tourPub/matches/m1', {
      round: 1, position: 1, status: 'scheduled', updatedAt: now, updatedBy: ADM_MISC,
    });
    await put('siteSettings/global', { maintenanceMode: false, updatedAt: now, updatedBy: SUPER });

    await put('teams/teamPub', teamDoc(BOB, { status: 'published' }, now));
    await put('teams/teamPending', teamDoc(BOB, { status: 'pending' }, now));
    await put('teams/teamClosedRecruit', teamDoc(BOB, { status: 'published', recruitmentOpen: false }, now));
    await put('teams/teamOther', teamDoc(ERIN, { status: 'published' }, now));
    await put('guilds/guildPub', guildDoc(BOB, { status: 'published' }, now));

    await put('badges/b1', { name: 'Founder', createdAt: now, updatedAt: now, createdBy: SUPER, updatedBy: SUPER });
    await put(`badgeAwards/${ALICE}_b1`, { uid: ALICE, badgeId: 'b1', awardedBy: SUPER, awardedAt: now });
    await put(`badgeAwards/${CAROL}_b1`, { uid: CAROL, badgeId: 'b1', awardedBy: SUPER, awardedAt: now });

    await put(`users/${ALICE}/notifications/n1`, {
      type: 'application.decision', refColl: 'teamApplications', refId: 'old_alice',
      status: 'accepted', read: false, createdAt: now,
    });
    await put('adminLogs/existingLog', { actorUid: SUPER, action: 'seed', targetPath: 'admins/someone', createdAt: now });
    await put(`adminLogs/${ADM_CARDS}Log`, { actorUid: ADM_CARDS, action: 'card.update', targetPath: 'sensitivityCards/cardPub', createdAt: now });
    await put('reports/rep1', { reporterUid: ALICE, targetType: 'team', targetId: 'teamPub', reasonCode: 'spam', status: 'open', createdAt: now });
    await put('cardSubmissions/sub1', {
      applicantUid: ALICE, brand: 'Xiaomi', model: 'Redmi Seed', sensitivity: scores(),
      status: 'pending', submittedAt: now, updatedAt: now,
    });
  });
}

// Seeds an application document directly (rules disabled).
async function seedApp(coll, target, applicant, over = {}) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const now = new Date();
    await setDoc(doc(ctx.firestore(), coll, `${target}_${applicant}`), {
      applicantUid: applicant, targetId: target, status: 'pending', submittedAt: now, updatedAt: now, ...over,
    });
  });
}

// ---------- write helpers ----------
const logDoc = (actor, targetPath, action = 'admin.change') => ({ actorUid: actor, action, targetPath, createdAt: T() });

// Admin create/update, paired with its audit log in ONE batch.
async function adminWrite(actor, kind, uid, data, opts = {}) {
  const { logId = 'log1', logTarget = `admins/${uid}`, logActor = actor, withLog = true, noLogId = false } = opts;
  const db = dbOf(actor);
  const b = writeBatch(db);
  const payload = noLogId ? data : { ...data, logId };
  if (kind === 'create') b.set(doc(db, 'admins', uid), payload);
  else b.update(doc(db, 'admins', uid), payload);
  if (withLog) b.set(doc(db, 'adminLogs', logId), logDoc(logActor, logTarget));
  return b.commit();
}

const adminUpdate = (perms, over = {}) => ({ permissions: perms, updatedAt: T(), updatedBy: SUPER, ...over });

async function blockWrite(actor, uid, blocked, opts = {}) {
  const { logId = 'blog1', withLog = true, extra = {} } = opts;
  const db = dbOf(actor);
  const b = writeBatch(db);
  b.set(doc(db, 'userBlocks', uid), { blocked, updatedAt: T(), updatedBy: actor, logId, ...extra });
  if (withLog) b.set(doc(db, 'adminLogs', logId), logDoc(actor, `userBlocks/${uid}`, blocked ? 'user.block' : 'user.unblock'));
  return b.commit();
}

// Simulates an edit made in the Firebase Console (which bypasses rules). Admin
// management is Console-only, so tests that need a changed admin document use this.
async function consoleEdit(uid, data) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), 'admins', uid), data);
  });
}

// Decision on an application or card submission plus its notification, in one batch.
async function decide({ actor, coll, id, applicant, status = 'accepted', notif = true, notifTo = applicant, update = {}, notifOver = {}, members = false, targetColl, targetId }) {
  const db = dbOf(actor);
  const b = writeBatch(db);
  b.update(doc(db, coll, id), { status, updatedAt: T(), decidedBy: actor, decidedAt: T(), ...update });
  if (notif) {
    b.set(doc(db, 'users', notifTo, 'notifications', `${coll}_${id}`), {
      type: coll === 'cardSubmissions' ? 'submission.decision' : 'application.decision',
      refColl: coll, refId: id, status, read: false, createdAt: T(), ...notifOver,
    });
  }
  if (members) {
    b.set(doc(db, targetColl, targetId, 'members', applicant), { uid: applicant, role: 'member', joinedAt: T() });
    b.set(doc(db, 'users', applicant, 'memberships', `${targetColl}_${targetId}`), { targetColl, targetId, joinedAt: T() });
  }
  return b.commit();
}

// ---------- environment ----------
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-ffhub', firestore: { rules: RULES } });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await seed();
});

// =====================================================================
describe('visitor (not signed in)', () => {
  test('reads a published card', () => ok(getDoc(doc(anon(), 'sensitivityCards', 'cardPub'))));
  test('cannot read a draft card', () => no(getDoc(doc(anon(), 'sensitivityCards', 'cardDraft'))));
  test('lists published cards with the status filter', () =>
    ok(getDocs(query(collection(anon(), 'sensitivityCards'), where('status', '==', 'published')))));
  test('cannot list cards without the status filter', () => no(getDocs(collection(anon(), 'sensitivityCards'))));
  test('reads published news, not drafts', async () => {
    await ok(getDoc(doc(anon(), 'news', 'newsPub')));
    await no(getDoc(doc(anon(), 'news', 'newsDraft')));
  });
  test('reads published team, not pending team', async () => {
    await ok(getDoc(doc(anon(), 'teams', 'teamPub')));
    await no(getDoc(doc(anon(), 'teams', 'teamPending')));
  });
  test('reads site settings, badges and public profiles', async () => {
    await ok(getDoc(doc(anon(), 'siteSettings', 'global')));
    await ok(getDoc(doc(anon(), 'badges', 'b1')));
    await ok(getDoc(doc(anon(), 'publicProfiles', ALICE)));
  });
  test('reads matches of a published tournament', () => ok(getDoc(doc(anon(), 'tournaments', 'tourPub', 'matches', 'm1'))));
  test('cannot read private data', async () => {
    await no(getDoc(doc(anon(), 'users', ALICE)));
    await no(getDoc(doc(anon(), 'users', ALICE, 'favorites', 'cardPub')));
    await no(getDoc(doc(anon(), 'users', ALICE, 'notifications', 'n1')));
    await no(getDoc(doc(anon(), 'admins', SUPER)));
    await no(getDoc(doc(anon(), 'adminLogs', 'existingLog')));
    await no(getDoc(doc(anon(), 'userBlocks', DAVE)));
    await no(getDoc(doc(anon(), 'reports', 'rep1')));
    await no(getDoc(doc(anon(), 'cardSubmissions', 'sub1')));
  });
  test('cannot read applications', async () => {
    await seedApp('teamApplications', 'teamPub', ALICE);
    await no(getDoc(doc(anon(), 'teamApplications', `teamPub_${ALICE}`)));
  });
  test('cannot write anything', async () => {
    await no(setDoc(doc(anon(), 'sensitivityCards', 'x'), cardDoc('x')));
    await no(setDoc(doc(anon(), 'users', 'x'), userDoc()));
    await no(setDoc(doc(anon(), 'teams', 'x'), teamDoc('x')));
    await no(setDoc(doc(anon(), 'reports', 'x'), reportDoc('x')));
    await no(setDoc(doc(anon(), 'admins', 'x'), newAdmin([])));
  });
  test('cannot create an application', () =>
    no(setDoc(doc(anon(), 'teamApplications', 'teamPub_anon'), appDoc('anon', 'teamPub'))));
});

// =====================================================================
describe('SUPER ADMIN protection and CONSOLE-ONLY admin management (every website write to admins/{uid} is denied)', () => {
  test('Super Admin reads and lists admin documents', async () => {
    await ok(getDoc(doc(dbOf(SUPER), 'admins', ADM_CARDS)));
    await ok(getDocs(collection(dbOf(SUPER), 'admins')));
  });
  test('an admin reads only their own admin document', async () => {
    await ok(getDoc(doc(dbOf(ADM_CARDS), 'admins', ADM_CARDS)));
    await no(getDoc(doc(dbOf(ADM_CARDS), 'admins', ADM_CONTENT)));
    await no(getDocs(collection(dbOf(ADM_CARDS), 'admins')));
  });
  test('an ordinary user cannot read admin documents', async () => {
    await no(getDoc(doc(dbOf(ALICE), 'admins', SUPER)));
    await no(getDocs(collection(dbOf(ALICE), 'admins')));
  });

  test('Super Admin cannot create an admin from the website, even with a paired log (Console-only)', () =>
    no(adminWrite(SUPER, 'create', CAROL, newAdmin(['manageCards', 'viewUsers']))));
  test('Super Admin cannot create an admin with no permissions from the website either', () =>
    no(adminWrite(SUPER, 'create', CAROL, newAdmin([]))));
  test('create without logId is denied', () =>
    no(adminWrite(SUPER, 'create', CAROL, newAdmin(['manageCards']), { noLogId: true, withLog: false })));
  test('create with logId but no log document in the batch is denied', () =>
    no(adminWrite(SUPER, 'create', CAROL, newAdmin(['manageCards']), { withLog: false })));
  test('create reusing a log that already exists is denied', () =>
    no(adminWrite(SUPER, 'create', CAROL, newAdmin(['manageCards']), { logId: 'existingLog', withLog: false })));
  test('create whose log points at another target is denied', () =>
    no(adminWrite(SUPER, 'create', CAROL, newAdmin(['manageCards']), { logTarget: 'admins/someoneElse' })));
  test('create whose log names another actor is denied', () =>
    no(adminWrite(SUPER, 'create', CAROL, newAdmin(['manageCards']), { logActor: ALICE })));
  test('cannot create a superAdmin from the website', () =>
    no(adminWrite(SUPER, 'create', CAROL, newAdmin(['manageCards'], { role: 'superAdmin' }))));
  test('cannot create an admin with an unknown permission', () =>
    no(adminWrite(SUPER, 'create', CAROL, newAdmin(['manageEverything']))));
  test('cannot create an admin with an extra field', () =>
    no(adminWrite(SUPER, 'create', CAROL, newAdmin([], { isOwner: true }))));
  test('cannot create an admin document for yourself', () =>
    no(adminWrite(SUPER, 'create', SUPER, newAdmin([]))));
  test('cannot create over an existing superAdmin document', () =>
    no(adminWrite(SUPER, 'create', SUPER2, newAdmin(['manageCards']))));
  test('create with a spoofed createdBy is denied', () =>
    no(adminWrite(SUPER, 'create', CAROL, newAdmin([], { createdBy: ALICE }))));
  test('create with a client-chosen createdAt is denied', () =>
    no(adminWrite(SUPER, 'create', CAROL, newAdmin([], { createdAt: new Date('2020-01-01') }))));

  test('Super Admin cannot grant permissions from the website (Console-only)', () =>
    no(adminWrite(SUPER, 'update', ADM_CARDS, adminUpdate(['manageCards', 'manageContent']))));
  test('Super Admin cannot revoke permissions from the website (Console-only)', () =>
    no(adminWrite(SUPER, 'update', ADM_ALL, adminUpdate(['manageCards']))));
  test('Super Admin cannot deactivate or reactivate an admin from the website (Console-only)', async () => {
    await no(adminWrite(SUPER, 'update', ADM_CARDS, { active: false, updatedAt: T(), updatedBy: SUPER }, { logId: 'l-a' }));
    await no(adminWrite(SUPER, 'update', ADM_OFF, { active: true, updatedAt: T(), updatedBy: SUPER }, { logId: 'l-b' }));
  });
  test('update without a paired log is denied', () =>
    no(adminWrite(SUPER, 'update', ADM_CARDS, adminUpdate(['manageCards', 'manageContent']), { withLog: false })));
  test('update without logId is denied', () =>
    no(adminWrite(SUPER, 'update', ADM_CARDS, adminUpdate(['manageContent']), { noLogId: true, withLog: false })));
  test('update cannot turn an admin into a superAdmin', () =>
    no(adminWrite(SUPER, 'update', ADM_CARDS, adminUpdate(['manageCards'], { role: 'superAdmin' }))));
  test('update cannot rewrite createdAt', () =>
    no(adminWrite(SUPER, 'update', ADM_CARDS, adminUpdate(['manageCards'], { createdAt: new Date('2020-01-01') }))));

  test('NO ONE can modify the original Super Admin from the website (even the Super Admin)', async () => {
    await no(adminWrite(SUPER, 'update', SUPER, { active: false, updatedAt: T(), updatedBy: SUPER }));
    await no(adminWrite(SUPER, 'update', SUPER, { role: 'admin', permissions: [], updatedAt: T(), updatedBy: SUPER }));
  });
  test('a second superAdmin cannot downgrade the first', () =>
    no(adminWrite(SUPER2, 'update', SUPER, { role: 'admin', permissions: [], active: true, updatedAt: T(), updatedBy: SUPER2 })));
  test('an admin cannot modify the Super Admin', async () => {
    await no(adminWrite(ADM_ALL, 'update', SUPER, { role: 'admin', updatedAt: T(), updatedBy: ADM_ALL }));
    await no(updateDoc(doc(dbOf(ADM_ALL), 'admins', SUPER), { active: false }));
  });
  test('NO ONE can delete admin documents from the website', async () => {
    await no(deleteDoc(doc(dbOf(SUPER), 'admins', ADM_CARDS)));
    await no(deleteDoc(doc(dbOf(SUPER), 'admins', SUPER)));
    await no(deleteDoc(doc(dbOf(SUPER), 'admins', SUPER2)));
    await no(deleteDoc(doc(dbOf(ADM_ALL), 'admins', ADM_CARDS)));
  });

  test('an admin with EVERY permission cannot create admins', () =>
    no(adminWrite(ADM_ALL, 'create', CAROL, { ...newAdmin(['manageCards']), createdBy: ADM_ALL, updatedBy: ADM_ALL })));
  test('an admin cannot grant themselves permissions', () =>
    no(adminWrite(ADM_CARDS, 'update', ADM_CARDS, { permissions: ['manageCards', 'manageSettings'], updatedAt: T(), updatedBy: ADM_CARDS })));
  test('an admin cannot reactivate themselves', () =>
    no(adminWrite(ADM_OFF, 'update', ADM_OFF, { active: true, updatedAt: T(), updatedBy: ADM_OFF })));
  test('an admin cannot edit another admin', () =>
    no(adminWrite(ADM_ALL, 'update', ADM_CARDS, { permissions: [], updatedAt: T(), updatedBy: ADM_ALL })));
  test('an ordinary user cannot create their own admin or superAdmin document', async () => {
    await no(setDoc(doc(dbOf(ALICE), 'admins', ALICE), newAdmin(['manageCards'], { createdBy: ALICE, updatedBy: ALICE, logId: 'x' })));
    await no(setDoc(doc(dbOf(ALICE), 'admins', ALICE), { role: 'superAdmin' }));
  });
  test('an inactive admin loses Super-Admin-granted power but cannot manage admins either', () =>
    no(adminWrite(ADM_OFF, 'create', CAROL, { ...newAdmin([]), createdBy: ADM_OFF, updatedBy: ADM_OFF })));
});

// =====================================================================
describe('admin permission boundaries', () => {
  test('manageCards admin writes cards', () => ok(setDoc(doc(dbOf(ADM_CARDS), 'sensitivityCards', 'n1'), cardDoc(ADM_CARDS))));
  test('manageCards admin cannot write news, tournaments, events or settings', async () => {
    await no(setDoc(doc(dbOf(ADM_CARDS), 'news', 'n1'), curatedDoc(ADM_CARDS)));
    await no(setDoc(doc(dbOf(ADM_CARDS), 'tournaments', 'n1'), curatedDoc(ADM_CARDS)));
    await no(setDoc(doc(dbOf(ADM_CARDS), 'events', 'n1'), curatedDoc(ADM_CARDS)));
    await no(setDoc(doc(dbOf(ADM_CARDS), 'siteSettings', 'global'), { updatedAt: T(), updatedBy: ADM_CARDS }));
  });
  test('manageContent admin writes news but not cards or tournaments', async () => {
    await ok(setDoc(doc(dbOf(ADM_CONTENT), 'news', 'n1'), curatedDoc(ADM_CONTENT)));
    await no(setDoc(doc(dbOf(ADM_CONTENT), 'sensitivityCards', 'n1'), cardDoc(ADM_CONTENT)));
    await no(setDoc(doc(dbOf(ADM_CONTENT), 'tournaments', 'n1'), curatedDoc(ADM_CONTENT)));
  });
  test('manageTournaments / manageEvents / manageSettings / manageBadges admin', async () => {
    await ok(setDoc(doc(dbOf(ADM_MISC), 'tournaments', 'n1'), curatedDoc(ADM_MISC)));
    await ok(setDoc(doc(dbOf(ADM_MISC), 'events', 'n1'), curatedDoc(ADM_MISC)));
    await ok(setDoc(doc(dbOf(ADM_MISC), 'siteSettings', 'global'), { maintenanceMode: true, updatedAt: T(), updatedBy: ADM_MISC }));
    await no(setDoc(doc(dbOf(ADM_MISC), 'news', 'n1'), curatedDoc(ADM_MISC)));
  });
  test('an admin with NO permissions can write nothing', async () => {
    await no(setDoc(doc(dbOf(ADM_NONE), 'sensitivityCards', 'n1'), cardDoc(ADM_NONE)));
    await no(setDoc(doc(dbOf(ADM_NONE), 'news', 'n1'), curatedDoc(ADM_NONE)));
    await no(getDocs(collection(dbOf(ADM_NONE), 'users')));
  });
  test('an INACTIVE admin has no permissions', async () => {
    await no(setDoc(doc(dbOf(ADM_OFF), 'sensitivityCards', 'n1'), cardDoc(ADM_OFF)));
    await no(setDoc(doc(dbOf(ADM_OFF), 'news', 'n1'), curatedDoc(ADM_OFF)));
    await no(getDoc(doc(dbOf(ADM_OFF), 'sensitivityCards', 'cardDraft')));
  });
  test('a permission revoked in the Console takes effect', async () => {
    await ok(setDoc(doc(dbOf(ADM_CONTENT), 'news', 'n1'), curatedDoc(ADM_CONTENT)));
    await consoleEdit(ADM_CONTENT, { permissions: [] }); // Console edit
    await no(setDoc(doc(dbOf(ADM_CONTENT), 'news', 'n2'), curatedDoc(ADM_CONTENT)));
  });
  test('a permission granted in the Console takes effect', async () => {
    await no(setDoc(doc(dbOf(ADM_NONE), 'news', 'n1'), curatedDoc(ADM_NONE)));
    await consoleEdit(ADM_NONE, { permissions: ['manageContent'] }); // Console edit
    await ok(setDoc(doc(dbOf(ADM_NONE), 'news', 'n1'), curatedDoc(ADM_NONE)));
  });
  test('deactivating in the Console takes effect immediately', async () => {
    await consoleEdit(ADM_CARDS, { active: false }); // Console edit
    await no(setDoc(doc(dbOf(ADM_CARDS), 'sensitivityCards', 'n1'), cardDoc(ADM_CARDS)));
  });
  test('only the Super Admin deletes cards and curated content', async () => {
    await no(deleteDoc(doc(dbOf(ADM_ALL), 'sensitivityCards', 'cardPub2')));
    await no(deleteDoc(doc(dbOf(ADM_ALL), 'news', 'newsPub')));
    await ok(deleteDoc(doc(dbOf(SUPER), 'sensitivityCards', 'cardPub2')));
    await ok(deleteDoc(doc(dbOf(SUPER), 'news', 'newsPub')));
  });
  test('Super Admin writes every area', async () => {
    await ok(setDoc(doc(dbOf(SUPER), 'sensitivityCards', 'n1'), cardDoc(SUPER)));
    await ok(setDoc(doc(dbOf(SUPER), 'news', 'n1'), curatedDoc(SUPER)));
    await ok(setDoc(doc(dbOf(SUPER), 'events', 'n1'), curatedDoc(SUPER)));
    await ok(setDoc(doc(dbOf(SUPER), 'siteSettings', 'global'), { updatedAt: T(), updatedBy: SUPER }));
  });
  test('viewUsers is required to read private user profiles', async () => {
    await ok(getDoc(doc(dbOf(ADM_BLOCK), 'users', ALICE)));
    await ok(getDocs(collection(dbOf(ADM_BLOCK), 'users')));
    await no(getDoc(doc(dbOf(ADM_CARDS), 'users', ALICE)));
    await no(getDoc(doc(dbOf(ADM_TEAMS), 'users', ALICE)));
  });
  test('an admin cannot write to a collection the rules do not know', async () => {
    await no(setDoc(doc(dbOf(ADM_ALL), 'secrets', 'x'), { a: 1 }));
    await no(setDoc(doc(dbOf(SUPER), 'secrets', 'x'), { a: 1 }));
  });
  test('excluded communication collections are denied even for the Super Admin', async () => {
    for (const c of ['messages', 'comments', 'chats', 'chatRooms', 'privateMessages']) {
      await no(setDoc(doc(dbOf(SUPER), c, 'x'), { text: 'hi', status: 'published' }));
      await no(getDoc(doc(dbOf(SUPER), c, 'x')));
    }
  });
});

// =====================================================================
describe('admin activity logs: adminLogs/{id}', () => {
  const log = (actor, over = {}) => ({ actorUid: actor, action: 'card.update', targetPath: 'sensitivityCards/cardPub', createdAt: T(), ...over });
  test('active admin creates a log for themselves', () => ok(setDoc(doc(dbOf(ADM_CARDS), 'adminLogs', 'l1'), log(ADM_CARDS))));
  test('Super Admin creates a log', () => ok(setDoc(doc(dbOf(SUPER), 'adminLogs', 'l1'), log(SUPER))));
  test('ordinary user cannot create a log', () => no(setDoc(doc(dbOf(ALICE), 'adminLogs', 'l1'), log(ALICE))));
  test('inactive admin cannot create a log', () => no(setDoc(doc(dbOf(ADM_OFF), 'adminLogs', 'l1'), log(ADM_OFF))));
  test('actorUid must be the caller', () => no(setDoc(doc(dbOf(ADM_CARDS), 'adminLogs', 'l1'), log(SUPER))));
  test('createdAt must be the server time', () => no(setDoc(doc(dbOf(ADM_CARDS), 'adminLogs', 'l1'), log(ADM_CARDS, { createdAt: new Date('2020-01-01') }))));
  test('extra fields are denied', () => no(setDoc(doc(dbOf(ADM_CARDS), 'adminLogs', 'l1'), log(ADM_CARDS, { note: 'x' }))));
  test('logs are immutable and undeletable, even for the Super Admin', async () => {
    await no(updateDoc(doc(dbOf(SUPER), 'adminLogs', 'existingLog'), { action: 'tampered' }));
    await no(deleteDoc(doc(dbOf(SUPER), 'adminLogs', 'existingLog')));
    await no(deleteDoc(doc(dbOf(ADM_CARDS), 'adminLogs', `${ADM_CARDS}Log`)));
  });
  test('Super Admin reads every log', async () => {
    await ok(getDoc(doc(dbOf(SUPER), 'adminLogs', `${ADM_CARDS}Log`)));
    await ok(getDocs(collection(dbOf(SUPER), 'adminLogs')));
  });
  test('an admin reads only their own logs', async () => {
    await ok(getDoc(doc(dbOf(ADM_CARDS), 'adminLogs', `${ADM_CARDS}Log`)));
    await ok(getDocs(query(collection(dbOf(ADM_CARDS), 'adminLogs'), where('actorUid', '==', ADM_CARDS))));
    await no(getDoc(doc(dbOf(ADM_CARDS), 'adminLogs', 'existingLog')));
    await no(getDocs(collection(dbOf(ADM_CARDS), 'adminLogs')));
  });
  test('ordinary users cannot read logs', () => no(getDoc(doc(dbOf(ALICE), 'adminLogs', 'existingLog'))));
});

// =====================================================================
describe('blocking and unblocking: userBlocks/{uid}', () => {
  test('blockUsers admin blocks and unblocks a user (logged)', async () => {
    await ok(blockWrite(ADM_BLOCK, CAROL, true, { logId: 'b1' }));
    await ok(blockWrite(ADM_BLOCK, CAROL, false, { logId: 'b2' }));
  });
  test('Super Admin blocks a user', () => ok(blockWrite(SUPER, CAROL, true)));
  test('blocking without a paired log is denied', () => no(blockWrite(ADM_BLOCK, CAROL, true, { withLog: false })));
  test('block record with an extra field is denied', () => no(blockWrite(ADM_BLOCK, CAROL, true, { extra: { reason: 'x' } })));
  test('an admin without blockUsers cannot block', () => no(blockWrite(ADM_CARDS, CAROL, true)));
  test('an inactive admin cannot block', () => no(blockWrite(ADM_OFF, CAROL, true)));
  test('an ordinary user cannot block anyone, nor unblock themselves', async () => {
    await no(blockWrite(ALICE, CAROL, true));
    await no(setDoc(doc(dbOf(DAVE), 'userBlocks', DAVE), { blocked: false, updatedAt: T(), updatedBy: DAVE, logId: 'x' }));
  });
  test('an admin can never be blocked', async () => {
    await no(blockWrite(ADM_BLOCK, ADM_CARDS, true, { logId: 'b1' }));
    await no(blockWrite(ADM_BLOCK, ADM_ALL, true, { logId: 'b2' }));
  });
  test('the Super Admin can never be blocked, even by another superAdmin', async () => {
    await no(blockWrite(SUPER2, SUPER, true, { logId: 'b1' }));
    await no(blockWrite(ADM_ALL, SUPER, true, { logId: 'b2' }));
  });
  test('block records cannot be deleted', () => no(deleteDoc(doc(dbOf(SUPER), 'userBlocks', DAVE))));
  test('a user can read their own block record; others cannot', async () => {
    await ok(getDoc(doc(dbOf(DAVE), 'userBlocks', DAVE)));
    await no(getDoc(doc(dbOf(ALICE), 'userBlocks', DAVE)));
    await ok(getDoc(doc(dbOf(ADM_BLOCK), 'userBlocks', DAVE)));
    await ok(getDocs(collection(dbOf(ADM_BLOCK), 'userBlocks')));
    await no(getDocs(collection(dbOf(ADM_CARDS), 'userBlocks')));
  });
  test('a blocked user cannot apply, list, submit, report or publish a profile', async () => {
    await no(setDoc(doc(dbOf(DAVE), 'teamApplications', `teamPub_${DAVE}`), appDoc(DAVE, 'teamPub')));
    await no(setDoc(doc(dbOf(DAVE), 'teams', 'dTeam'), teamDoc(DAVE)));
    await no(setDoc(doc(dbOf(DAVE), 'cardSubmissions', 'dSub'), submissionDoc(DAVE)));
    await no(setDoc(doc(dbOf(DAVE), 'reports', 'dRep'), reportDoc(DAVE)));
    await no(setDoc(doc(dbOf(DAVE), 'publicProfiles', DAVE), publicDoc({ nickname: 'Dave' })));
  });
  test('a blocked user can still read public data and keep a private profile', async () => {
    await ok(getDoc(doc(dbOf(DAVE), 'sensitivityCards', 'cardPub')));
    await ok(setDoc(doc(dbOf(DAVE), 'users', DAVE), userDoc({ displayName: 'Dave' })));
  });
  test('a user with an explicit blocked:false record is not blocked', () =>
    ok(setDoc(doc(dbOf(ERIN), 'teamApplications', `teamPub_${ERIN}`), appDoc(ERIN, 'teamPub'))));
  test('a user unblocked by staff can apply again', async () => {
    await ok(blockWrite(ADM_BLOCK, DAVE, false));
    await ok(setDoc(doc(dbOf(DAVE), 'teamApplications', `teamPub_${DAVE}`), appDoc(DAVE, 'teamPub')));
  });
  test('a user blocked by staff can no longer apply', async () => {
    await ok(blockWrite(ADM_BLOCK, CAROL, true));
    await no(setDoc(doc(dbOf(CAROL), 'teamApplications', `teamPub_${CAROL}`), appDoc(CAROL, 'teamPub')));
  });
  test('a blocked user may still cancel their own pending application', async () => {
    await seedApp('teamApplications', 'teamPub', DAVE);
    await ok(updateDoc(doc(dbOf(DAVE), 'teamApplications', `teamPub_${DAVE}`), { status: 'cancelled', updatedAt: T() }));
  });
});

// =====================================================================
describe('private profile: users/{uid}', () => {
  test('owner creates the profile with createdAt', () => ok(setDoc(doc(dbOf(CAROL), 'users', CAROL), userDoc({ displayName: 'Carol' }))));
  test('owner creates a full profile', () =>
    ok(setDoc(doc(dbOf(CAROL), 'users', CAROL), userDoc({
      displayName: 'Carol', nickname: 'CarolFF', gameUid: '123456789', favoriteCharacter: 'Alok',
      preferredMode: 'BR Ranked', introduction: 'Hello there',
    }))));
  test('first write without createdAt is denied (the old ensureUserProfile bug)', () =>
    no(setDoc(doc(dbOf(CAROL), 'users', CAROL), { displayName: 'Carol', updatedAt: T() }, { merge: true })));
  test('later update preserves createdAt', () =>
    ok(updateDoc(doc(dbOf(ALICE), 'users', ALICE), { nickname: 'AliceFF', updatedAt: T() })));
  test('update cannot change createdAt', () =>
    no(updateDoc(doc(dbOf(ALICE), 'users', ALICE), { createdAt: new Date('2020-01-01'), updatedAt: T() })));
  test('update needs the server time', () =>
    no(updateDoc(doc(dbOf(ALICE), 'users', ALICE), { nickname: 'x', updatedAt: new Date('2020-01-01') })));
  test('privileged or unknown fields are denied', async () => {
    await no(updateDoc(doc(dbOf(ALICE), 'users', ALICE), { role: 'superAdmin', updatedAt: T() }));
    await no(updateDoc(doc(dbOf(ALICE), 'users', ALICE), { isAdmin: true, updatedAt: T() }));
    await no(updateDoc(doc(dbOf(ALICE), 'users', ALICE), { permissions: ['manageCards'], updatedAt: T() }));
    await no(updateDoc(doc(dbOf(ALICE), 'users', ALICE), { email: 'a@b.c', updatedAt: T() }));
  });
  test('field limits: introduction, display name, non-https photo', async () => {
    await no(updateDoc(doc(dbOf(ALICE), 'users', ALICE), { introduction: 'x'.repeat(501), updatedAt: T() }));
    await no(updateDoc(doc(dbOf(ALICE), 'users', ALICE), { displayName: '', updatedAt: T() }));
    await no(updateDoc(doc(dbOf(ALICE), 'users', ALICE), { photoURL: 'http://example.com/a.png', updatedAt: T() }));
  });
  test('another user cannot read or write it', async () => {
    await no(getDoc(doc(dbOf(CAROL), 'users', ALICE)));
    await no(updateDoc(doc(dbOf(CAROL), 'users', ALICE), { nickname: 'hax', updatedAt: T() }));
    await no(setDoc(doc(dbOf(CAROL), 'users', ALICE), userDoc()));
  });
  test('owner reads and deletes their own profile', async () => {
    await ok(getDoc(doc(dbOf(ALICE), 'users', ALICE)));
    await ok(deleteDoc(doc(dbOf(ALICE), 'users', ALICE)));
  });
  test('an admin without viewUsers cannot delete; Super Admin can', async () => {
    await no(deleteDoc(doc(dbOf(ADM_ALL), 'users', ALICE)));
    await ok(deleteDoc(doc(dbOf(SUPER), 'users', ALICE)));
  });
});

describe('public profile (opt-in): publicProfiles/{uid}', () => {
  test('anyone reads a public profile', async () => {
    await ok(getDoc(doc(anon(), 'publicProfiles', ALICE)));
    await ok(getDocs(collection(anon(), 'publicProfiles')));
  });
  test('the private profile stays private even when a public profile exists', () => no(getDoc(doc(anon(), 'users', ALICE))));
  test('owner opts in with the public subset only', () =>
    ok(setDoc(doc(dbOf(CAROL), 'publicProfiles', CAROL), publicDoc({
      photoURL: 'https://example.com/c.png', gameUid: '123456789', favoriteCharacter: 'Alok',
      preferredMode: 'BR', introduction: 'Hi',
    }))));
  test('private-only fields cannot be copied into the public profile', async () => {
    await no(setDoc(doc(dbOf(CAROL), 'publicProfiles', CAROL), publicDoc({ email: 'c@example.com' })));
    await no(setDoc(doc(dbOf(CAROL), 'publicProfiles', CAROL), publicDoc({ role: 'admin' })));
    await no(setDoc(doc(dbOf(CAROL), 'publicProfiles', CAROL), publicDoc({ favorites: ['a'] })));
  });
  test('nobody else can create or edit it', async () => {
    await no(setDoc(doc(dbOf(ALICE), 'publicProfiles', CAROL), publicDoc()));
    await no(updateDoc(doc(dbOf(CAROL), 'publicProfiles', ALICE), { nickname: 'hax', updatedAt: T() }));
  });
  test('owner edits and preserves createdAt', async () => {
    await ok(updateDoc(doc(dbOf(ALICE), 'publicProfiles', ALICE), { introduction: 'new', updatedAt: T() }));
    await no(updateDoc(doc(dbOf(ALICE), 'publicProfiles', ALICE), { createdAt: new Date('2020-01-01'), updatedAt: T() }));
  });
  test('non-https photo is denied', () =>
    no(setDoc(doc(dbOf(CAROL), 'publicProfiles', CAROL), publicDoc({ photoURL: 'http://x.test/a.png' }))));
  test('owner opts out by deleting', () => ok(deleteDoc(doc(dbOf(ALICE), 'publicProfiles', ALICE))));
  test('only moderateProfiles (or the Super Admin) can take a profile down', async () => {
    await no(deleteDoc(doc(dbOf(CAROL), 'publicProfiles', ALICE)));
    await no(deleteDoc(doc(dbOf(ADM_CARDS), 'publicProfiles', ALICE)));
    await ok(deleteDoc(doc(dbOf(ADM_TEAMS), 'publicProfiles', ALICE)));
  });
  test('badges: owner and staff read awards; anyone reads awards of a public profile only', async () => {
    await ok(getDoc(doc(dbOf(ALICE), 'badgeAwards', `${ALICE}_b1`)));
    await ok(getDoc(doc(anon(), 'badgeAwards', `${ALICE}_b1`)));
    await no(getDoc(doc(anon(), 'badgeAwards', `${CAROL}_b1`)));
    await ok(getDoc(doc(dbOf(ADM_MISC), 'badgeAwards', `${CAROL}_b1`)));
    await ok(getDocs(query(collection(anon(), 'badgeAwards'), where('uid', '==', ALICE))));
    await no(getDocs(query(collection(anon(), 'badgeAwards'), where('uid', '==', CAROL))));
  });
  test('badge management needs manageBadges', async () => {
    await ok(setDoc(doc(dbOf(ADM_MISC), 'badges', 'b2'), { name: 'Pro', createdAt: T(), updatedAt: T(), createdBy: ADM_MISC, updatedBy: ADM_MISC }));
    await no(setDoc(doc(dbOf(ADM_CARDS), 'badges', 'b3'), { name: 'Pro', createdAt: T(), updatedAt: T(), createdBy: ADM_CARDS, updatedBy: ADM_CARDS }));
    await no(setDoc(doc(dbOf(ADM_CARDS), 'badgeAwards', `${BOB}_b1`), { uid: BOB, badgeId: 'b1', awardedBy: ADM_CARDS, awardedAt: T() }));
    await no(setDoc(doc(dbOf(ALICE), 'badgeAwards', `${ALICE}_b9`), { uid: ALICE, badgeId: 'b9', awardedBy: ALICE, awardedAt: T() }));
  });
  test('awarding a badge for an existing badge succeeds; unknown badge fails', async () => {
    await ok(setDoc(doc(dbOf(ADM_MISC), 'badgeAwards', `${BOB}_b1`), { uid: BOB, badgeId: 'b1', awardedBy: ADM_MISC, awardedAt: T() }));
    await no(setDoc(doc(dbOf(ADM_MISC), 'badgeAwards', `${BOB}_nope`), { uid: BOB, badgeId: 'nope', awardedBy: ADM_MISC, awardedAt: T() }));
  });
});

// =====================================================================
describe('private subcollections: favorites, recently viewed', () => {
  const fav = (id) => ({ cardId: id, createdAt: T() });
  test('owner favorites a published card', () => ok(setDoc(doc(dbOf(CAROL), 'users', CAROL, 'favorites', 'cardPub'), fav('cardPub'))));
  test('cannot favorite a draft or missing card', async () => {
    await no(setDoc(doc(dbOf(CAROL), 'users', CAROL, 'favorites', 'cardDraft'), fav('cardDraft')));
    await no(setDoc(doc(dbOf(CAROL), 'users', CAROL, 'favorites', 'nope'), fav('nope')));
  });
  test('cannot write another user\'s favorites', () => no(setDoc(doc(dbOf(CAROL), 'users', ALICE, 'favorites', 'cardPub2'), fav('cardPub2'))));
  test('favorites are private and removable by the owner', async () => {
    await no(getDoc(doc(dbOf(CAROL), 'users', ALICE, 'favorites', 'cardPub')));
    await no(getDoc(doc(dbOf(ADM_ALL), 'users', ALICE, 'favorites', 'cardPub')));
    await ok(deleteDoc(doc(dbOf(ALICE), 'users', ALICE, 'favorites', 'cardPub')));
  });
  const rv = (t, i) => ({ itemType: t, itemId: i, viewedAt: T() });
  test('owner records and refreshes a recently viewed item', async () => {
    await ok(setDoc(doc(dbOf(CAROL), 'users', CAROL, 'recentlyViewed', 'card_cardPub'), rv('card', 'cardPub')));
    await ok(setDoc(doc(dbOf(CAROL), 'users', CAROL, 'recentlyViewed', 'card_cardPub'), rv('card', 'cardPub')));
  });
  test('document ID must match type and item', () => no(setDoc(doc(dbOf(CAROL), 'users', CAROL, 'recentlyViewed', 'wrong'), rv('card', 'cardPub'))));
  test('unknown item type and client timestamps are denied', async () => {
    await no(setDoc(doc(dbOf(CAROL), 'users', CAROL, 'recentlyViewed', 'secret_x'), rv('secret', 'x')));
    await no(setDoc(doc(dbOf(CAROL), 'users', CAROL, 'recentlyViewed', 'card_x'), { itemType: 'card', itemId: 'x', viewedAt: new Date('2020-01-01') }));
  });
  test('recently viewed is private to the owner', async () => {
    await ok(setDoc(doc(dbOf(CAROL), 'users', CAROL, 'recentlyViewed', 'card_cardPub'), rv('card', 'cardPub')));
    await no(getDoc(doc(dbOf(ALICE), 'users', CAROL, 'recentlyViewed', 'card_cardPub')));
    await no(setDoc(doc(dbOf(ALICE), 'users', CAROL, 'recentlyViewed', 'card_x'), rv('card', 'x')));
  });
});

// =====================================================================
describe('notifications (fixed templates, never free text)', () => {
  test('owner reads their notifications; others cannot', async () => {
    await ok(getDoc(doc(dbOf(ALICE), 'users', ALICE, 'notifications', 'n1')));
    await no(getDoc(doc(dbOf(CAROL), 'users', ALICE, 'notifications', 'n1')));
    await no(getDoc(doc(dbOf(ADM_ALL), 'users', ALICE, 'notifications', 'n1')));
  });
  test('owner marks as read, but cannot change anything else', async () => {
    await ok(updateDoc(doc(dbOf(ALICE), 'users', ALICE, 'notifications', 'n1'), { read: true }));
    await no(updateDoc(doc(dbOf(ALICE), 'users', ALICE, 'notifications', 'n1'), { status: 'rejected' }));
    await no(updateDoc(doc(dbOf(CAROL), 'users', ALICE, 'notifications', 'n1'), { read: true }));
  });
  test('owner deletes a notification', () => ok(deleteDoc(doc(dbOf(ALICE), 'users', ALICE, 'notifications', 'n1'))));
  test('nobody can forge a notification outside a real decision', async () => {
    const n = { type: 'application.decision', refColl: 'teamApplications', refId: 'teamPub_alice', status: 'accepted', read: false, createdAt: T() };
    await no(setDoc(doc(dbOf(ALICE), 'users', ALICE, 'notifications', 'teamApplications_teamPub_alice'), n));
    await no(setDoc(doc(dbOf(BOB), 'users', ALICE, 'notifications', 'teamApplications_teamPub_alice'), n));
    await no(setDoc(doc(dbOf(SUPER), 'users', ALICE, 'notifications', 'teamApplications_teamPub_alice'), n));
  });
  test('free-text notifications are denied for everyone, including the Super Admin', async () => {
    await no(setDoc(doc(dbOf(SUPER), 'users', ALICE, 'notifications', 'free'), {
      type: 'info', title: 'Hi', body: 'private message', read: false, createdAt: T(),
    }));
    await no(setDoc(doc(dbOf(BOB), 'users', ALICE, 'notifications', 'free'), {
      type: 'application.decision', refColl: 'teamApplications', refId: 'x', status: 'accepted', read: false, createdAt: T(), body: 'hello',
    }));
  });
});

// =====================================================================
describe('team applications: create, read, cancel, decide, ownership', () => {
  const A = (uid) => `teamPub_${uid}`;
  const appRef = (db, uid) => doc(db, 'teamApplications', A(uid));

  describe('create', () => {
    test('a signed-in user applies to a published, recruiting team', () => ok(setDoc(appRef(dbOf(ALICE), ALICE), appDoc(ALICE, 'teamPub'))));
    test('a guild application and a tournament registration use the same shape', async () => {
      await ok(setDoc(doc(dbOf(ALICE), 'guildApplications', `guildPub_${ALICE}`), appDoc(ALICE, 'guildPub')));
      await ok(setDoc(doc(dbOf(ALICE), 'tournamentRegistrations', `tourPub_${ALICE}`), appDoc(ALICE, 'tourPub')));
    });
    test('wrong document ID is denied', () => no(setDoc(doc(dbOf(ALICE), 'teamApplications', 'whatever'), appDoc(ALICE, 'teamPub'))));
    test('cannot apply as someone else', async () => {
      await no(setDoc(appRef(dbOf(ALICE), BOB), appDoc(BOB, 'teamPub')));
      await no(setDoc(appRef(dbOf(ALICE), ALICE), appDoc(BOB, 'teamPub')));
    });
    test('cannot create an already-decided application', async () => {
      await no(setDoc(appRef(dbOf(ALICE), ALICE), appDoc(ALICE, 'teamPub', { status: 'accepted' })));
      await no(setDoc(appRef(dbOf(ALICE), ALICE), appDoc(ALICE, 'teamPub', { status: 'cancelled' })));
    });
    test('pending, closed-recruitment, missing and draft targets are denied', async () => {
      await no(setDoc(doc(dbOf(ALICE), 'teamApplications', `teamPending_${ALICE}`), appDoc(ALICE, 'teamPending')));
      await no(setDoc(doc(dbOf(ALICE), 'teamApplications', `teamClosedRecruit_${ALICE}`), appDoc(ALICE, 'teamClosedRecruit')));
      await no(setDoc(doc(dbOf(ALICE), 'teamApplications', `ghost_${ALICE}`), appDoc(ALICE, 'ghost')));
      await no(setDoc(doc(dbOf(ALICE), 'tournamentRegistrations', `tourClosed_${ALICE}`), appDoc(ALICE, 'tourClosed')));
      await no(setDoc(doc(dbOf(ALICE), 'tournamentRegistrations', `tourDraft_${ALICE}`), appDoc(ALICE, 'tourDraft')));
    });
    test('a leader cannot apply to their own team', () => no(setDoc(appRef(dbOf(BOB), BOB), appDoc(BOB, 'teamPub'))));
    test('free-text and extra fields are denied (no messaging)', async () => {
      await no(setDoc(appRef(dbOf(ALICE), ALICE), appDoc(ALICE, 'teamPub', { message: 'let me in' })));
      await no(setDoc(appRef(dbOf(ALICE), ALICE), appDoc(ALICE, 'teamPub', { decidedBy: ALICE })));
    });
    test('timestamps must be the server time', () =>
      no(setDoc(appRef(dbOf(ALICE), ALICE), appDoc(ALICE, 'teamPub', { submittedAt: new Date('2020-01-01') }))));
    test('a second application to the same target cannot overwrite the first', async () => {
      await ok(setDoc(appRef(dbOf(ALICE), ALICE), appDoc(ALICE, 'teamPub')));
      await no(setDoc(appRef(dbOf(ALICE), ALICE), appDoc(ALICE, 'teamPub')));
    });
    test('an application to an unknown collection name is denied', () =>
      no(setDoc(doc(dbOf(ALICE), 'clanApplications', `x_${ALICE}`), appDoc(ALICE, 'x'))));
  });

  describe('read', () => {
    beforeEach(() => seedApp('teamApplications', 'teamPub', ALICE));
    test('the applicant reads their own application', async () => {
      await ok(getDoc(appRef(dbOf(ALICE), ALICE)));
      await ok(getDocs(query(collection(dbOf(ALICE), 'teamApplications'), where('applicantUid', '==', ALICE))));
    });
    test('another user cannot', async () => {
      await no(getDoc(appRef(dbOf(CAROL), ALICE)));
      await no(getDocs(query(collection(dbOf(CAROL), 'teamApplications'), where('applicantUid', '==', ALICE))));
    });
    test('the team leader reads applications to their team', async () => {
      await ok(getDoc(appRef(dbOf(BOB), ALICE)));
      await ok(getDocs(query(collection(dbOf(BOB), 'teamApplications'), where('targetId', '==', 'teamPub'))));
    });
    test('the leader of a different team cannot', () => no(getDoc(appRef(dbOf(ERIN), ALICE))));
    test('moderateTeams staff and the Super Admin can; other staff cannot', async () => {
      await ok(getDoc(appRef(dbOf(ADM_TEAMS), ALICE)));
      await ok(getDoc(appRef(dbOf(SUPER), ALICE)));
      await no(getDoc(appRef(dbOf(ADM_GUILDS), ALICE)));
      await no(getDoc(appRef(dbOf(ADM_CARDS), ALICE)));
    });
  });

  describe('cancel (applicant)', () => {
    beforeEach(() => seedApp('teamApplications', 'teamPub', ALICE));
    test('applicant cancels their pending application', () =>
      ok(updateDoc(appRef(dbOf(ALICE), ALICE), { status: 'cancelled', updatedAt: T() })));
    test('cancel cannot touch other fields', async () => {
      await no(updateDoc(appRef(dbOf(ALICE), ALICE), { status: 'cancelled', updatedAt: T(), targetId: 'teamOther' }));
      await no(updateDoc(appRef(dbOf(ALICE), ALICE), { status: 'cancelled', updatedAt: T(), decidedBy: ALICE }));
    });
    test('another user cannot cancel it', () => no(updateDoc(appRef(dbOf(CAROL), ALICE), { status: 'cancelled', updatedAt: T() })));
    test('the leader cannot "cancel" it either (decision path only)', () => no(updateDoc(appRef(dbOf(BOB), ALICE), { status: 'cancelled', updatedAt: T() })));
    test('the applicant cannot accept their own application', async () => {
      await no(updateDoc(appRef(dbOf(ALICE), ALICE), { status: 'accepted', updatedAt: T() }));
      await no(decide({ actor: ALICE, coll: 'teamApplications', id: A(ALICE), applicant: ALICE }));
    });
    test('an accepted or rejected application cannot be cancelled', async () => {
      await seedApp('teamApplications', 'teamPub', CAROL, { status: 'accepted' });
      await seedApp('teamApplications', 'teamPub', DAVE, { status: 'rejected' });
      await no(updateDoc(appRef(dbOf(CAROL), CAROL), { status: 'cancelled', updatedAt: T() }));
      await no(updateDoc(appRef(dbOf(DAVE), DAVE), { status: 'cancelled', updatedAt: T() }));
    });
    test('a cancelled application cannot be reopened', async () => {
      await ok(updateDoc(appRef(dbOf(ALICE), ALICE), { status: 'cancelled', updatedAt: T() }));
      await no(updateDoc(appRef(dbOf(ALICE), ALICE), { status: 'pending', updatedAt: T() }));
    });
    test('only a cancelled application can be deleted by its applicant (re-apply path)', async () => {
      await no(deleteDoc(appRef(dbOf(ALICE), ALICE)));
      await ok(updateDoc(appRef(dbOf(ALICE), ALICE), { status: 'cancelled', updatedAt: T() }));
      await ok(deleteDoc(appRef(dbOf(ALICE), ALICE)));
      await ok(setDoc(appRef(dbOf(ALICE), ALICE), appDoc(ALICE, 'teamPub')));
    });
    test('a rejected application cannot be deleted by the applicant', async () => {
      await seedApp('teamApplications', 'teamPub', CAROL, { status: 'rejected' });
      await no(deleteDoc(appRef(dbOf(CAROL), CAROL)));
    });
    test('only the Super Admin deletes arbitrary applications', async () => {
      await no(deleteDoc(appRef(dbOf(ADM_ALL), ALICE)));
      await no(deleteDoc(appRef(dbOf(BOB), ALICE)));
      await ok(deleteDoc(appRef(dbOf(SUPER), ALICE)));
    });
  });

  describe('decision (leader or permitted staff)', () => {
    beforeEach(() => seedApp('teamApplications', 'teamPub', ALICE));
    const d = (actor, over = {}) => decide({ actor, coll: 'teamApplications', id: A(ALICE), applicant: ALICE, ...over });

    test('the leader accepts, with the notification in the same batch', () => ok(d(BOB, { status: 'accepted' })));
    test('the leader rejects', () => ok(d(BOB, { status: 'rejected' })));
    test('moderateTeams staff and the Super Admin decide', async () => {
      await ok(d(ADM_TEAMS));
      await seedApp('teamApplications', 'teamPub', CAROL);
      await ok(decide({ actor: SUPER, coll: 'teamApplications', id: A(CAROL), applicant: CAROL, status: 'rejected' }));
    });
    test('the leader of ANOTHER team cannot decide', () => no(d(ERIN)));
    test('a random user cannot decide', () => no(d(CAROL)));
    test('staff without moderateTeams cannot decide', async () => {
      await no(d(ADM_GUILDS));
      await no(d(ADM_CARDS));
      await no(d(ADM_NONE));
      await no(d(ADM_OFF));
    });
    test('a decision without its notification is denied', () => no(d(BOB, { notif: false })));
    test('a notification addressed to someone else is denied', () => no(d(BOB, { notifTo: CAROL })));
    test('a notification whose status differs from the decision is denied', () => no(d(BOB, { notifOver: { status: 'rejected' } })));
    test('a notification with free text is denied', () => no(d(BOB, { notifOver: { body: 'welcome!' } })));
    test('a decision cannot be "pending" or any other status', async () => {
      await no(d(BOB, { status: 'pending' }));
      await no(d(BOB, { status: 'cancelled' }));
      await no(d(BOB, { status: 'approved', notifOver: { status: 'approved' } }));
    });
    test('decidedBy cannot be spoofed', () => no(d(BOB, { update: { decidedBy: ERIN } })));
    test('a decision cannot rewrite the applicant or target', async () => {
      await no(d(BOB, { update: { applicantUid: CAROL } }));
      await no(d(BOB, { update: { targetId: 'teamOther' } }));
    });
    test('a decided application cannot be decided again', async () => {
      await ok(d(BOB, { status: 'rejected' }));
      await env.withSecurityRulesDisabled(async (ctx) => { await deleteDoc(doc(ctx.firestore(), 'users', ALICE, 'notifications', `teamApplications_${A(ALICE)}`)); });
      await no(d(BOB, { status: 'accepted' }));
    });
    test('a cancelled application cannot be decided', async () => {
      await ok(updateDoc(appRef(dbOf(ALICE), ALICE), { status: 'cancelled', updatedAt: T() }));
      await no(d(BOB));
    });
    test('a blocked leader cannot decide', async () => {
      await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), 'userBlocks', BOB), { blocked: true, updatedAt: new Date(), updatedBy: SUPER, logId: 'x' }); });
      await no(d(BOB));
    });
    test('the applicant reads the decision notification and nobody else does', async () => {
      await ok(d(BOB));
      await ok(getDoc(doc(dbOf(ALICE), 'users', ALICE, 'notifications', `teamApplications_${A(ALICE)}`)));
      await no(getDoc(doc(dbOf(BOB), 'users', ALICE, 'notifications', `teamApplications_${A(ALICE)}`)));
    });
  });

  describe('membership after acceptance', () => {
    beforeEach(() => seedApp('teamApplications', 'teamPub', ALICE));
    const accept = (actor, over = {}) => decide({
      actor, coll: 'teamApplications', id: A(ALICE), applicant: ALICE, members: true,
      targetColl: 'teams', targetId: 'teamPub', ...over,
    });
    test('the leader accepts and creates the roster and membership documents together', async () => {
      await ok(accept(BOB));
      await ok(getDoc(doc(dbOf(ALICE), 'teams', 'teamPub', 'members', ALICE)));
      await ok(getDoc(doc(dbOf(ALICE), 'users', ALICE, 'memberships', 'teams_teamPub')));
    });
    test('a roster entry for a still-pending application is denied', async () => {
      const db = dbOf(BOB);
      const b = writeBatch(db);
      b.set(doc(db, 'teams', 'teamPub', 'members', ALICE), { uid: ALICE, role: 'member', joinedAt: T() });
      await no(b.commit());
    });
    test('a roster entry for someone who never applied is denied', () =>
      no(setDoc(doc(dbOf(BOB), 'teams', 'teamPub', 'members', CAROL), { uid: CAROL, role: 'member', joinedAt: T() })));
    test('a non-leader cannot create roster entries, even for an accepted applicant', async () => {
      await ok(decide({ actor: BOB, coll: 'teamApplications', id: A(ALICE), applicant: ALICE }));
      await no(setDoc(doc(dbOf(CAROL), 'teams', 'teamPub', 'members', ALICE), { uid: ALICE, role: 'member', joinedAt: T() }));
      await no(setDoc(doc(dbOf(ALICE), 'teams', 'teamPub', 'members', ALICE), { uid: ALICE, role: 'member', joinedAt: T() }));
    });
    test('a roster entry cannot grant a leader role', async () => {
      await ok(decide({ actor: BOB, coll: 'teamApplications', id: A(ALICE), applicant: ALICE }));
      await no(setDoc(doc(dbOf(BOB), 'teams', 'teamPub', 'members', ALICE), { uid: ALICE, role: 'leader', joinedAt: T() }));
    });
    test('roster visibility: member, leader and staff; strangers cannot list', async () => {
      await ok(accept(BOB));
      await ok(getDocs(collection(dbOf(ALICE), 'teams', 'teamPub', 'members')));
      await ok(getDocs(collection(dbOf(BOB), 'teams', 'teamPub', 'members')));
      await ok(getDocs(collection(dbOf(ADM_TEAMS), 'teams', 'teamPub', 'members')));
      await no(getDocs(collection(dbOf(CAROL), 'teams', 'teamPub', 'members')));
      await no(getDocs(collection(anon(), 'teams', 'teamPub', 'members')));
    });
    test('a roster entry is publicly readable only if the member opted into a public profile', async () => {
      await ok(accept(BOB));
      await ok(getDoc(doc(anon(), 'teams', 'teamPub', 'members', ALICE)));
    });
    test('a member leaves by deleting their own entries; others cannot remove them', async () => {
      await ok(accept(BOB));
      await no(deleteDoc(doc(dbOf(CAROL), 'teams', 'teamPub', 'members', ALICE)));
      await ok(deleteDoc(doc(dbOf(ALICE), 'teams', 'teamPub', 'members', ALICE)));
      await ok(deleteDoc(doc(dbOf(ALICE), 'users', ALICE, 'memberships', 'teams_teamPub')));
    });
    test('the leader can remove a member', async () => {
      await ok(accept(BOB));
      await ok(deleteDoc(doc(dbOf(BOB), 'teams', 'teamPub', 'members', ALICE)));
    });
    test('roster entries cannot be edited', async () => {
      await ok(accept(BOB));
      await no(updateDoc(doc(dbOf(BOB), 'teams', 'teamPub', 'members', ALICE), { role: 'member' }));
    });
    test('memberships are private to the owner and viewUsers staff', async () => {
      await ok(accept(BOB));
      await ok(getDoc(doc(dbOf(ALICE), 'users', ALICE, 'memberships', 'teams_teamPub')));
      await no(getDoc(doc(dbOf(CAROL), 'users', ALICE, 'memberships', 'teams_teamPub')));
      await ok(getDoc(doc(dbOf(ADM_BLOCK), 'users', ALICE, 'memberships', 'teams_teamPub')));
    });
  });

  describe('guild applications and tournament registrations', () => {
    test('the guild leader decides a guild application; a team leader cannot', async () => {
      await seedApp('guildApplications', 'guildPub', ALICE);
      await no(decide({ actor: ERIN, coll: 'guildApplications', id: `guildPub_${ALICE}`, applicant: ALICE }));
      await no(decide({ actor: ADM_TEAMS, coll: 'guildApplications', id: `guildPub_${ALICE}`, applicant: ALICE }));
      await ok(decide({ actor: BOB, coll: 'guildApplications', id: `guildPub_${ALICE}`, applicant: ALICE }));
    });
    test('moderateGuilds staff decide guild applications', async () => {
      await seedApp('guildApplications', 'guildPub', ALICE);
      await ok(decide({ actor: ADM_GUILDS, coll: 'guildApplications', id: `guildPub_${ALICE}`, applicant: ALICE }));
    });
    test('tournament registrations are decided by manageTournaments staff only', async () => {
      await seedApp('tournamentRegistrations', 'tourPub', ALICE);
      await no(decide({ actor: BOB, coll: 'tournamentRegistrations', id: `tourPub_${ALICE}`, applicant: ALICE }));
      await no(decide({ actor: ADM_TEAMS, coll: 'tournamentRegistrations', id: `tourPub_${ALICE}`, applicant: ALICE }));
      await ok(decide({ actor: ADM_MISC, coll: 'tournamentRegistrations', id: `tourPub_${ALICE}`, applicant: ALICE }));
    });
    test('registrations are readable by the applicant and tournament staff only', async () => {
      await seedApp('tournamentRegistrations', 'tourPub', ALICE);
      await ok(getDoc(doc(dbOf(ALICE), 'tournamentRegistrations', `tourPub_${ALICE}`)));
      await ok(getDoc(doc(dbOf(ADM_MISC), 'tournamentRegistrations', `tourPub_${ALICE}`)));
      await no(getDoc(doc(dbOf(BOB), 'tournamentRegistrations', `tourPub_${ALICE}`)));
    });
  });
});

// =====================================================================
describe('team and guild listings (moderated)', () => {
  const mk = (coll, id, db, data) => setDoc(doc(db, coll, id), data);

  test('a user creates a pending team and a pending guild', async () => {
    await ok(mk('teams', 't1', dbOf(ALICE), teamDoc(ALICE)));
    await ok(mk('guilds', 'g1', dbOf(ALICE), guildDoc(ALICE, { description: 'We win', level: 5, logo: 'https://example.com/l.png', rules: 'Be nice' })));
  });
  test('PROVISIONAL, limit UNRESOLVED: the rules do not cap listings per user (no number is approved or invented)', async () => {
    await ok(mk('teams', 't1', dbOf(ALICE), teamDoc(ALICE)));
    await ok(mk('teams', 't2', dbOf(ALICE), teamDoc(ALICE, { name: 'Beta' })));
    await ok(mk('guilds', 'g1', dbOf(ALICE), guildDoc(ALICE)));
  });
  test('full team detail fields are accepted', () =>
    ok(mk('teams', 't1', dbOf(ALICE), teamDoc(ALICE, {
      requirements: 'Level 50+', preferredMode: 'BR', playstyle: 'Aggressive', language: 'English',
      playingTimes: '8pm-11pm PKT', playerExperience: 'Intermediate',
    }))));
  test('a new listing cannot start published, be led by someone else, or set staff fields', async () => {
    await no(mk('teams', 't1', dbOf(ALICE), teamDoc(ALICE, { status: 'published' })));
    await no(mk('teams', 't1', dbOf(ALICE), teamDoc(BOB)));
    await no(mk('guilds', 'g1', dbOf(ALICE), guildDoc(ALICE, { verified: true })));
    await no(mk('guilds', 'g1', dbOf(ALICE), guildDoc(ALICE, { rank: 1 })));
    await no(mk('teams', 't1', dbOf(ALICE), teamDoc(ALICE, { reviewedBy: ADM_TEAMS })));
  });
  test('unknown, contact or messaging fields are denied', async () => {
    await no(mk('teams', 't1', dbOf(ALICE), teamDoc(ALICE, { whatsapp: '+920000000' })));
    await no(mk('teams', 't1', dbOf(ALICE), teamDoc(ALICE, { chatRoomId: 'x' })));
  });
  test('guild level has a lower bound only; logo must be https or repo asset', async () => {
    await ok(mk('guilds', 'g1', dbOf(ALICE), guildDoc(ALICE, { level: 5000 })));
    await no(mk('guilds', 'g2', dbOf(ALICE), guildDoc(ALICE, { level: 0 })));
    await no(mk('guilds', 'g3', dbOf(ALICE), guildDoc(ALICE, { logo: 'http://example.com/l.png' })));
    await ok(mk('guilds', 'g4', dbOf(ALICE), guildDoc(ALICE, { logo: 'assets/guilds/logo.png' })));
  });
  test('name and text length limits', async () => {
    await no(mk('teams', 't1', dbOf(ALICE), teamDoc(ALICE, { name: '' })));
    await no(mk('teams', 't1', dbOf(ALICE), teamDoc(ALICE, { requirements: 'x'.repeat(501) })));
  });
  test('anonymous cannot create a listing', () => no(mk('teams', 't1', anon(), teamDoc('x'))));

  test('visitors read published listings only; the leader and moderators read pending ones', async () => {
    await ok(getDoc(doc(anon(), 'guilds', 'guildPub')));
    await no(getDoc(doc(anon(), 'teams', 'teamPending')));
    await ok(getDoc(doc(dbOf(BOB), 'teams', 'teamPending')));
    await ok(getDoc(doc(dbOf(ADM_TEAMS), 'teams', 'teamPending')));
    await no(getDoc(doc(dbOf(CAROL), 'teams', 'teamPending')));
    await no(getDoc(doc(dbOf(ADM_GUILDS), 'teams', 'teamPending')));
    await ok(getDocs(query(collection(anon(), 'teams'), where('status', '==', 'published'))));
  });

  test('leader toggles recruiting and closes a published team without re-review', async () => {
    await ok(updateDoc(doc(dbOf(BOB), 'teams', 'teamPub'), { recruitmentOpen: false, updatedAt: T() }));
    await ok(updateDoc(doc(dbOf(BOB), 'teams', 'teamPub'), { status: 'closed', updatedAt: T() }));
  });
  test('a content edit must send the listing back to pending', async () => {
    await ok(updateDoc(doc(dbOf(BOB), 'teams', 'teamPub'), { name: 'Alpha Two', status: 'pending', updatedAt: T() }));
  });
  test('a content edit that keeps the listing published is denied', () =>
    no(updateDoc(doc(dbOf(BOB), 'teams', 'teamPub'), { name: 'Sneaky', updatedAt: T() })));
  test('the leader cannot publish, verify, rank, review or hand over the listing', async () => {
    await no(updateDoc(doc(dbOf(BOB), 'teams', 'teamPending'), { status: 'published', updatedAt: T() }));
    await no(updateDoc(doc(dbOf(BOB), 'guilds', 'guildPub'), { verified: true, updatedAt: T() }));
    await no(updateDoc(doc(dbOf(BOB), 'guilds', 'guildPub'), { rank: 1, updatedAt: T() }));
    await no(updateDoc(doc(dbOf(BOB), 'teams', 'teamPending'), { reviewedBy: BOB, status: 'pending', updatedAt: T() }));
    await no(updateDoc(doc(dbOf(BOB), 'teams', 'teamPub'), { leaderUid: CAROL, status: 'pending', updatedAt: T() }));
  });
  test('another user or another team\'s leader cannot edit', async () => {
    await no(updateDoc(doc(dbOf(CAROL), 'teams', 'teamPub'), { recruitmentOpen: false, updatedAt: T() }));
    await no(updateDoc(doc(dbOf(ERIN), 'teams', 'teamPub'), { status: 'closed', updatedAt: T() }));
  });
  test('moderateTeams publishes and rejects with reviewer stamps', async () => {
    await ok(updateDoc(doc(dbOf(ADM_TEAMS), 'teams', 'teamPending'), { status: 'published', reviewedBy: ADM_TEAMS, reviewedAt: T(), updatedAt: T() }));
    await ok(updateDoc(doc(dbOf(ADM_TEAMS), 'teams', 'teamPub'), { status: 'rejected', reviewedBy: ADM_TEAMS, reviewedAt: T(), updatedAt: T() }));
  });
  test('a moderator must stamp themselves as reviewer and cannot edit content', async () => {
    await no(updateDoc(doc(dbOf(ADM_TEAMS), 'teams', 'teamPending'), { status: 'published', updatedAt: T() }));
    await no(updateDoc(doc(dbOf(ADM_TEAMS), 'teams', 'teamPending'), { status: 'published', reviewedBy: ERIN, reviewedAt: T(), updatedAt: T() }));
    await no(updateDoc(doc(dbOf(ADM_TEAMS), 'teams', 'teamPub'), { name: 'Hijacked', updatedAt: T() }));
    await no(updateDoc(doc(dbOf(ADM_TEAMS), 'teams', 'teamPub'), { leaderUid: ADM_TEAMS, updatedAt: T() }));
  });
  test('moderators are scoped: moderateGuilds cannot touch teams and vice versa', async () => {
    await no(updateDoc(doc(dbOf(ADM_GUILDS), 'teams', 'teamPending'), { status: 'published', reviewedBy: ADM_GUILDS, reviewedAt: T(), updatedAt: T() }));
    await no(updateDoc(doc(dbOf(ADM_TEAMS), 'guilds', 'guildPub'), { verified: true, updatedAt: T() }));
    await no(updateDoc(doc(dbOf(ADM_CARDS), 'teams', 'teamPending'), { status: 'published', reviewedBy: ADM_CARDS, reviewedAt: T(), updatedAt: T() }));
  });
  test('moderateGuilds verifies and ranks a guild; rank >= 1', async () => {
    await ok(updateDoc(doc(dbOf(ADM_GUILDS), 'guilds', 'guildPub'), { verified: true, rank: 1, updatedAt: T() }));
    await no(updateDoc(doc(dbOf(ADM_GUILDS), 'guilds', 'guildPub'), { rank: 0, updatedAt: T() }));
  });
  test('verified and rank do not exist on teams', () =>
    no(updateDoc(doc(dbOf(ADM_TEAMS), 'teams', 'teamPub'), { verified: true, updatedAt: T() })));
  test('delete: leader or Super Admin only', async () => {
    await no(deleteDoc(doc(dbOf(CAROL), 'teams', 'teamPub')));
    await no(deleteDoc(doc(dbOf(ADM_ALL), 'teams', 'teamPub')));
    await ok(deleteDoc(doc(dbOf(BOB), 'teams', 'teamPending')));
    await ok(deleteDoc(doc(dbOf(SUPER), 'teams', 'teamPub')));
  });

  describe('guild announcements are NOT supported (applications-only communication)', () => {
    const ann = (db, over = {}) => setDoc(doc(db, 'guilds', 'guildPub', 'announcements', 'a1'), { title: 'Scrim', body: 'Friday 8pm', createdAt: T(), createdBy: BOB, ...over });
    test('nobody can post an announcement: leader, member, staff, Super Admin, visitor', async () => {
      await no(ann(dbOf(BOB)));
      await no(ann(dbOf(CAROL), { createdBy: CAROL }));
      await no(ann(dbOf(ADM_GUILDS), { createdBy: ADM_GUILDS }));
      await no(ann(dbOf(SUPER), { createdBy: SUPER }));
      await no(ann(anon()));
    });
    test('nobody can read an announcement, even if one exists in the database', async () => {
      await env.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'guilds', 'guildPub', 'members', ALICE), { uid: ALICE, role: 'member', joinedAt: new Date() });
        await setDoc(doc(ctx.firestore(), 'guilds', 'guildPub', 'announcements', 'a1'), { title: 'Old', body: 'x', createdAt: new Date(), createdBy: BOB });
      });
      await no(getDoc(doc(dbOf(ALICE), 'guilds', 'guildPub', 'announcements', 'a1')));
      await no(getDoc(doc(dbOf(BOB), 'guilds', 'guildPub', 'announcements', 'a1')));
      await no(getDoc(doc(dbOf(ADM_GUILDS), 'guilds', 'guildPub', 'announcements', 'a1')));
      await no(getDoc(doc(dbOf(SUPER), 'guilds', 'guildPub', 'announcements', 'a1')));
      await no(getDocs(collection(dbOf(BOB), 'guilds', 'guildPub', 'announcements')));
    });
    test('announcements cannot be edited or deleted, and no chat-like subcollection exists under teams or guilds', async () => {
      await env.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'guilds', 'guildPub', 'announcements', 'a1'), { title: 'Old', body: 'x', createdAt: new Date(), createdBy: BOB });
      });
      await no(updateDoc(doc(dbOf(BOB), 'guilds', 'guildPub', 'announcements', 'a1'), { body: 'edited' }));
      await no(deleteDoc(doc(dbOf(BOB), 'guilds', 'guildPub', 'announcements', 'a1')));
      await no(deleteDoc(doc(dbOf(SUPER), 'guilds', 'guildPub', 'announcements', 'a1')));
      for (const sub of ['messages', 'comments', 'chat', 'posts']) {
        await no(setDoc(doc(dbOf(BOB), 'guilds', 'guildPub', sub, 'x'), { body: 'hi', createdAt: T(), createdBy: BOB }));
        await no(setDoc(doc(dbOf(BOB), 'teams', 'teamPub', sub, 'x'), { body: 'hi', createdAt: T(), createdBy: BOB }));
      }
    });
  });
});

// =====================================================================
describe('card submissions (moderated)', () => {
  const S = (id) => doc(dbOf(ALICE), 'cardSubmissions', id);
  test('a user submits a card as pending', () => ok(setDoc(doc(dbOf(CAROL), 'cardSubmissions', 's1'), submissionDoc(CAROL))));
  test('cannot self-approve, impersonate or skip Free Look', async () => {
    await no(setDoc(doc(dbOf(CAROL), 'cardSubmissions', 's1'), submissionDoc(CAROL, { status: 'approved' })));
    await no(setDoc(doc(dbOf(CAROL), 'cardSubmissions', 's1'), submissionDoc(BOB)));
    const s = scores(); delete s.freeLook;
    await no(setDoc(doc(dbOf(CAROL), 'cardSubmissions', 's1'), submissionDoc(CAROL, { sensitivity: s })));
  });
  test('no upper bound or integer rule is assumed for submitted values', () =>
    ok(setDoc(doc(dbOf(CAROL), 'cardSubmissions', 's1'), submissionDoc(CAROL, { sensitivity: scores({ general: 1000.5 }) }))));
  test('negative values and non-numbers are denied', async () => {
    await no(setDoc(doc(dbOf(CAROL), 'cardSubmissions', 's1'), submissionDoc(CAROL, { sensitivity: scores({ general: -1 }) })));
    await no(setDoc(doc(dbOf(CAROL), 'cardSubmissions', 's1'), submissionDoc(CAROL, { sensitivity: scores({ general: '90' }) })));
  });
  test('anonymous cannot submit', () => no(setDoc(doc(anon(), 'cardSubmissions', 's1'), submissionDoc('x'))));
  test('submitter and reviewers read; others cannot', async () => {
    await ok(getDoc(S('sub1')));
    await ok(getDoc(doc(dbOf(ADM_REVIEW), 'cardSubmissions', 'sub1')));
    await ok(getDoc(doc(dbOf(SUPER), 'cardSubmissions', 'sub1')));
    await no(getDoc(doc(dbOf(CAROL), 'cardSubmissions', 'sub1')));
    await no(getDoc(doc(dbOf(ADM_CARDS), 'cardSubmissions', 'sub1')));
    await no(getDoc(doc(anon(), 'cardSubmissions', 'sub1')));
  });
  test('the submitter cancels while pending, then may delete', async () => {
    await ok(updateDoc(S('sub1'), { status: 'cancelled', updatedAt: T() }));
    await ok(deleteDoc(S('sub1')));
  });
  test('the submitter cannot edit the content or approve', async () => {
    await no(updateDoc(S('sub1'), { model: 'Changed', updatedAt: T() }));
    await no(updateDoc(S('sub1'), { status: 'approved', updatedAt: T() }));
  });
  test('a reviewer approves or rejects with the notification in the same batch', async () => {
    await ok(decide({ actor: ADM_REVIEW, coll: 'cardSubmissions', id: 'sub1', applicant: ALICE, status: 'approved' }));
  });
  test('a reviewer decision without a notification is denied', () =>
    no(decide({ actor: ADM_REVIEW, coll: 'cardSubmissions', id: 'sub1', applicant: ALICE, status: 'rejected', notif: false })));
  test('staff without reviewCardSubmissions cannot decide', async () => {
    await no(decide({ actor: ADM_CARDS, coll: 'cardSubmissions', id: 'sub1', applicant: ALICE, status: 'approved' }));
    await no(decide({ actor: ADM_OFF, coll: 'cardSubmissions', id: 'sub1', applicant: ALICE, status: 'approved' }));
  });
  test('a submission cannot be decided twice', async () => {
    await ok(decide({ actor: ADM_REVIEW, coll: 'cardSubmissions', id: 'sub1', applicant: ALICE, status: 'rejected' }));
    await env.withSecurityRulesDisabled(async (ctx) => { await deleteDoc(doc(ctx.firestore(), 'users', ALICE, 'notifications', 'cardSubmissions_sub1')); });
    await no(decide({ actor: ADM_REVIEW, coll: 'cardSubmissions', id: 'sub1', applicant: ALICE, status: 'approved' }));
  });
  test('approval does not publish: a reviewer without manageCards cannot write a card', () =>
    no(setDoc(doc(dbOf(ADM_REVIEW), 'sensitivityCards', 'n1'), cardDoc(ADM_REVIEW))));
});

// =====================================================================
describe('reports', () => {
  test('a user files a report', () => ok(setDoc(doc(dbOf(CAROL), 'reports', 'r1'), reportDoc(CAROL))));
  test('optional details are length-limited', async () => {
    await ok(setDoc(doc(dbOf(CAROL), 'reports', 'r1'), reportDoc(CAROL, { details: 'looks fake' })));
    await no(setDoc(doc(dbOf(CAROL), 'reports', 'r2'), reportDoc(CAROL, { details: 'x'.repeat(501) })));
  });
  test('cannot file as someone else, pre-resolved, or with an unknown target type', async () => {
    await no(setDoc(doc(dbOf(CAROL), 'reports', 'r1'), reportDoc(ALICE)));
    await no(setDoc(doc(dbOf(CAROL), 'reports', 'r1'), reportDoc(CAROL, { status: 'resolved' })));
    await no(setDoc(doc(dbOf(CAROL), 'reports', 'r1'), reportDoc(CAROL, { targetType: 'privateChat' })));
  });
  test('anonymous cannot report', () => no(setDoc(doc(anon(), 'reports', 'r1'), reportDoc('x'))));
  test('the reporter and handleReports staff read; others cannot', async () => {
    await ok(getDoc(doc(dbOf(ALICE), 'reports', 'rep1')));
    await ok(getDoc(doc(dbOf(ADM_BLOCK), 'reports', 'rep1')));
    await no(getDoc(doc(dbOf(CAROL), 'reports', 'rep1')));
    await no(getDoc(doc(dbOf(ADM_CARDS), 'reports', 'rep1')));
  });
  test('handleReports staff update the status with their stamp', async () => {
    await ok(updateDoc(doc(dbOf(ADM_BLOCK), 'reports', 'rep1'), { status: 'resolved', handledBy: ADM_BLOCK, handledAt: T() }));
    await no(updateDoc(doc(dbOf(ADM_BLOCK), 'reports', 'rep1'), { status: 'resolved', handledBy: ALICE, handledAt: T() }));
    await no(updateDoc(doc(dbOf(ADM_BLOCK), 'reports', 'rep1'), { status: 'resolved', targetId: 'other', handledBy: ADM_BLOCK, handledAt: T() }));
  });
  test('the reporter and non-report staff cannot update; only the Super Admin deletes', async () => {
    await no(updateDoc(doc(dbOf(ALICE), 'reports', 'rep1'), { status: 'dismissed' }));
    await no(updateDoc(doc(dbOf(ADM_CARDS), 'reports', 'rep1'), { status: 'dismissed', handledBy: ADM_CARDS, handledAt: T() }));
    await no(deleteDoc(doc(dbOf(ADM_BLOCK), 'reports', 'rep1')));
    await ok(deleteDoc(doc(dbOf(SUPER), 'reports', 'rep1')));
  });
});

// =====================================================================
describe('sensitivity cards (ready-made cards; value range UNRESOLVED)', () => {
  const C = (db, id) => doc(db, 'sensitivityCards', id);
  test('a manageCards admin creates a card with all six values', () => ok(setDoc(C(dbOf(ADM_CARDS), 'n1'), cardDoc(ADM_CARDS))));
  test('Free Look is required: a card without it is denied', () => {
    const s = scores(); delete s.freeLook;
    return no(setDoc(C(dbOf(ADM_CARDS), 'n1'), cardDoc(ADM_CARDS, { sensitivity: s })));
  });
  test('every one of the six values is required', async () => {
    for (const k of ['general', 'redDot', 'scope2x', 'scope4x', 'sniper']) {
      const s = scores(); delete s[k];
      await no(setDoc(C(dbOf(ADM_CARDS), 'n1'), cardDoc(ADM_CARDS, { sensitivity: s })));
    }
  });
  test('an extra sensitivity key is denied', () => no(setDoc(C(dbOf(ADM_CARDS), 'n1'), cardDoc(ADM_CARDS, { sensitivity: scores({ dragHeadshot: 100 }) }))));
  test('documents the UNRESOLVED range: no upper bound and no integer rule are assumed', async () => {
    await ok(setDoc(C(dbOf(ADM_CARDS), 'a'), cardDoc(ADM_CARDS, { sensitivity: scores({ general: 1000 }) })));
    await ok(setDoc(C(dbOf(ADM_CARDS), 'b'), cardDoc(ADM_CARDS, { sensitivity: scores({ general: 87.5 }) })));
    await ok(setDoc(C(dbOf(ADM_CARDS), 'c'), cardDoc(ADM_CARDS, { sensitivity: scores({ general: 0 }) })));
  });
  test('negative and non-numeric values are denied', async () => {
    await no(setDoc(C(dbOf(ADM_CARDS), 'a'), cardDoc(ADM_CARDS, { sensitivity: scores({ general: -1 }) })));
    await no(setDoc(C(dbOf(ADM_CARDS), 'b'), cardDoc(ADM_CARDS, { sensitivity: scores({ general: '90' }) })));
  });
  test('dpi must be a positive integer; popularRank an integer >= 1', async () => {
    await ok(setDoc(C(dbOf(ADM_CARDS), 'a'), cardDoc(ADM_CARDS, { dpi: 480, popularRank: 3 })));
    await no(setDoc(C(dbOf(ADM_CARDS), 'b'), cardDoc(ADM_CARDS, { dpi: 0 })));
    await no(setDoc(C(dbOf(ADM_CARDS), 'c'), cardDoc(ADM_CARDS, { popularRank: 0 })));
    await no(setDoc(C(dbOf(ADM_CARDS), 'd'), cardDoc(ADM_CARDS, { popularRank: 1.5 })));
  });
  test('images must be https or a repo asset path', async () => {
    await ok(setDoc(C(dbOf(ADM_CARDS), 'a'), cardDoc(ADM_CARDS, { imageUrl: 'assets/devices/x.png' })));
    await no(setDoc(C(dbOf(ADM_CARDS), 'b'), cardDoc(ADM_CARDS, { imageUrl: 'http://x.test/a.png' })));
    await no(setDoc(C(dbOf(ADM_CARDS), 'c'), cardDoc(ADM_CARDS, { imageUrl: 'javascript:alert(1)' })));
  });
  test('stamps cannot be spoofed', async () => {
    await no(setDoc(C(dbOf(ADM_CARDS), 'a'), cardDoc(ADM_CARDS, { createdBy: SUPER })));
    await no(setDoc(C(dbOf(ADM_CARDS), 'b'), cardDoc(ADM_CARDS, {}, new Date('2020-01-01'))));
  });
  test('an update keeps createdAt/createdBy and re-stamps updatedAt/updatedBy', async () => {
    await ok(updateDoc(C(dbOf(ADM_CARDS), 'cardPub'), { model: 'Renamed', updatedAt: T(), updatedBy: ADM_CARDS }));
    await no(updateDoc(C(dbOf(ADM_CARDS), 'cardPub'), { createdBy: SUPER, updatedAt: T(), updatedBy: ADM_CARDS }));
    await no(updateDoc(C(dbOf(ADM_CARDS), 'cardPub'), { model: 'X', updatedAt: T(), updatedBy: SUPER }));
  });
  test('unpublishing sets status to draft; a status outside draft/published is denied', async () => {
    await ok(updateDoc(C(dbOf(ADM_CARDS), 'cardPub'), { status: 'draft', updatedAt: T(), updatedBy: ADM_CARDS }));
    await no(updateDoc(C(dbOf(ADM_CARDS), 'cardPub'), { status: 'archived', updatedAt: T(), updatedBy: ADM_CARDS }));
  });
  test('ordinary users cannot write cards', async () => {
    await no(setDoc(C(dbOf(ALICE), 'n1'), cardDoc(ALICE)));
    await no(updateDoc(C(dbOf(ALICE), 'cardPub'), { model: 'x', updatedAt: T(), updatedBy: ALICE }));
  });
  test('drafts are staff-only', async () => {
    await ok(getDoc(C(dbOf(ADM_CARDS), 'cardDraft')));
    await no(getDoc(C(dbOf(ALICE), 'cardDraft')));
  });

  describe('version history: sensitivityCards/{id}/versions/{n}', () => {
    const v = (over = {}) => ({ version: 1, snapshot: cardDoc(ADM_CARDS, {}, new Date()), createdAt: T(), createdBy: ADM_CARDS, ...over });
    const VR = (db, id = 'v1') => doc(db, 'sensitivityCards', 'cardPub', 'versions', id);
    test('manageCards staff append a snapshot', () => ok(setDoc(VR(dbOf(ADM_CARDS)), v())));
    test('snapshots keep the six-value rule', () => {
      const s = scores(); delete s.freeLook;
      return no(setDoc(VR(dbOf(ADM_CARDS)), v({ snapshot: cardDoc(ADM_CARDS, { sensitivity: s }, new Date()) })));
    });
    test('createdBy cannot be spoofed; version must be an integer >= 1', async () => {
      await no(setDoc(VR(dbOf(ADM_CARDS)), v({ createdBy: SUPER })));
      await no(setDoc(VR(dbOf(ADM_CARDS)), v({ version: 0 })));
    });
    test('snapshots are immutable and undeletable, even for the Super Admin', async () => {
      await ok(setDoc(VR(dbOf(ADM_CARDS)), v()));
      await no(updateDoc(VR(dbOf(SUPER)), { version: 2 }));
      await no(deleteDoc(VR(dbOf(SUPER))));
    });
    test('history is staff-only and needs manageCards', async () => {
      await ok(setDoc(VR(dbOf(ADM_CARDS)), v()));
      await ok(getDoc(VR(dbOf(ADM_CARDS))));
      await no(getDoc(VR(dbOf(ALICE))));
      await no(getDoc(VR(anon())));
      await no(getDoc(VR(dbOf(ADM_CONTENT))));
      await no(setDoc(VR(dbOf(ADM_CONTENT), 'v2'), v()));
    });
  });
});

// =====================================================================
describe('curated content, tournaments, matches, events and settings', () => {
  test('curated content needs a status and at most 30 fields', async () => {
    await no(setDoc(doc(dbOf(ADM_CONTENT), 'news', 'n1'), { title: 'x', createdAt: T(), updatedAt: T(), createdBy: ADM_CONTENT, updatedBy: ADM_CONTENT }));
    await no(setDoc(doc(dbOf(ADM_CONTENT), 'news', 'n1'), curatedDoc(ADM_CONTENT, { status: 'live' })));
  });
  test('curated content: https or asset images only', async () => {
    await ok(setDoc(doc(dbOf(ADM_CONTENT), 'news', 'n1'), curatedDoc(ADM_CONTENT, { imageUrl: 'assets/news/a.png' })));
    await no(setDoc(doc(dbOf(ADM_CONTENT), 'news', 'n2'), curatedDoc(ADM_CONTENT, { imageUrl: 'ftp://x.test/a.png' })));
  });
  test('every curated collection is writable only with its own permission', async () => {
    const owner = { deviceBrands: ADM_CONTENT, characterCombos: ADM_CONTENT, glitches: ADM_CONTENT, news: ADM_CONTENT, characters: ADM_CONTENT, weapons: ADM_CONTENT, maps: ADM_CONTENT, tournaments: ADM_MISC, events: ADM_MISC };
    for (const [c, actor] of Object.entries(owner)) {
      await ok(setDoc(doc(dbOf(actor), c, 'n1'), curatedDoc(actor)));
      await no(setDoc(doc(dbOf(ALICE), c, 'n2'), curatedDoc(ALICE)));
      await ok(getDoc(doc(anon(), c, 'n1')));
    }
  });
  test('tournament matches: manageTournaments writes, public reads for published tournaments', async () => {
    const m = (over = {}) => ({ round: 1, position: 2, teamA: 'A', teamB: 'B', scoreA: 1, scoreB: 0, status: 'completed', updatedAt: T(), updatedBy: ADM_MISC, ...over });
    await ok(setDoc(doc(dbOf(ADM_MISC), 'tournaments', 'tourPub', 'matches', 'm2'), m()));
    await no(setDoc(doc(dbOf(ADM_CONTENT), 'tournaments', 'tourPub', 'matches', 'm3'), m({ updatedBy: ADM_CONTENT })));
    await no(setDoc(doc(dbOf(ALICE), 'tournaments', 'tourPub', 'matches', 'm3'), m({ updatedBy: ALICE })));
    await ok(getDoc(doc(anon(), 'tournaments', 'tourPub', 'matches', 'm2')));
    await no(getDoc(doc(anon(), 'tournaments', 'tourDraft', 'matches', 'm1')));
  });
  test('tournament matches validate round, scores and status', async () => {
    const m = (over = {}) => ({ round: 1, position: 1, status: 'scheduled', updatedAt: T(), updatedBy: ADM_MISC, ...over });
    await no(setDoc(doc(dbOf(ADM_MISC), 'tournaments', 'tourPub', 'matches', 'x'), m({ round: 0 })));
    await no(setDoc(doc(dbOf(ADM_MISC), 'tournaments', 'tourPub', 'matches', 'x'), m({ scoreA: -1 })));
    await no(setDoc(doc(dbOf(ADM_MISC), 'tournaments', 'tourPub', 'matches', 'x'), m({ status: 'cancelled' })));
    await no(setDoc(doc(dbOf(ADM_MISC), 'tournaments', 'tourPub', 'matches', 'x'), m({ updatedBy: SUPER })));
  });
  test('site settings: public read, one document, manageSettings only', async () => {
    await ok(getDoc(doc(anon(), 'siteSettings', 'global')));
    await ok(setDoc(doc(dbOf(ADM_MISC), 'siteSettings', 'global'), { maintenanceMode: true, updatedAt: T(), updatedBy: ADM_MISC }));
    await no(setDoc(doc(dbOf(ADM_MISC), 'siteSettings', 'other'), { maintenanceMode: true, updatedAt: T(), updatedBy: ADM_MISC }));
    await no(setDoc(doc(dbOf(ADM_CONTENT), 'siteSettings', 'global'), { maintenanceMode: true, updatedAt: T(), updatedBy: ADM_CONTENT }));
    await no(setDoc(doc(dbOf(ALICE), 'siteSettings', 'global'), { maintenanceMode: true, updatedAt: T(), updatedBy: ALICE }));
  });
});
