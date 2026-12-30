// Team and guild listings and applications. `coll` is 'teams' or 'guilds';
// `fs` is the 'firebase/firestore' module. The rules enforce who may do what.
const appColl = (coll) => (coll === 'teams' ? 'teamApplications' : 'guildApplications');
const SUBSTANTIVE = ['name', 'logo', 'description', 'level', 'rules', 'requirements',
  'preferredMode', 'playstyle', 'language', 'playingTimes', 'playerExperience'];

export async function createListing(db, fs, coll, uid, input) {
  const now = fs.serverTimestamp();
  const ref = fs.doc(fs.collection(db, coll));
  await fs.setDoc(ref, { recruitmentOpen: true, ...input, leaderUid: uid, status: 'pending', createdAt: now, updatedAt: now });
  return ref.id;
}

// A substantive edit returns to moderation and drops verification and rank.
export async function editListing(db, fs, coll, id, input) {
  const ref = fs.doc(db, coll, id);
  const old = (await fs.getDoc(ref)).data();
  // An empty form field and a missing field are the same thing, not an edit.
  const changes = Object.fromEntries(Object.entries(input).filter(([k, v]) => SUBSTANTIVE.includes(k) && v !== (old[k] ?? '')));
  if (!Object.keys(changes).length) return false;
  if (old.verified) changes.verified = false;
  if (old.rank != null) changes.rank = null;
  await fs.updateDoc(ref, { ...changes, status: 'pending', updatedAt: fs.serverTimestamp() });
  return true;
}

// A fixed-template notification. `uid` is the recipient.
const notice = (fs, db, uid, nid, type, refColl, refId, status) => [fs.doc(db, 'users', uid, 'notifications', nid),
  { type, refColl, refId, status, read: false, createdAt: fs.serverTimestamp() }];

// Closes, then tells current members and pending applicants. The notices are
// written one by one (a large batch would exceed Firestore's rule read limit),
// so a failed notice is counted and returned rather than undoing the closure.
export async function closeListing(db, fs, coll, id) {
  const ref = fs.doc(db, coll, id);
  await fs.updateDoc(ref, { status: 'closed', updatedAt: fs.serverTimestamp() });
  const listing = (await fs.getDoc(ref)).data();
  const members = (await fs.getDocs(fs.collection(db, coll, id, 'members'))).docs.map((d) => d.id);
  const pending = (await fs.getDocs(fs.query(fs.collection(db, appColl(coll)), fs.where('targetId', '==', id))))
    .docs.filter((d) => d.data().status === 'pending').map((d) => d.data().applicantUid);
  const sent = await Promise.allSettled([...new Set([...members, ...pending])].map((uid) => fs.setDoc(
    ...notice(fs, db, uid, `${coll}_${id}_closed_${listing.updatedAt.toMillis()}`, 'listing.closed', coll, id, 'closed'))));
  return sent.filter((r) => r.status === 'rejected').length;
}

// Publish or reject. `seen` is the listing exactly as the moderator read it: if
// the leader changed it or someone else decided first, the rules refuse.
export async function reviewListing(db, fs, coll, seen, uid, decision) {
  const { id, ...content } = seen;
  const now = fs.serverTimestamp();
  const logRef = fs.doc(fs.collection(db, 'adminLogs'));
  const batch = fs.writeBatch(db);
  batch.update(fs.doc(db, coll, id), { status: decision, reviewedBy: uid, reviewedAt: now, updatedAt: now,
    reviewedRevision: content.updatedAt, logId: logRef.id });
  batch.set(logRef, { actorUid: uid, action: 'listing.moderate', targetPath: `${coll}/${id}`, createdAt: now });
  batch.set(fs.doc(db, coll, id, 'reviews', logRef.id), { decision, reviewedBy: uid, reviewedAt: now, snapshot: content });
  await batch.commit();
}

// Every application gets its own ID; earlier records are never overwritten.
export async function apply(db, fs, coll, targetId, uid) {
  const now = fs.serverTimestamp();
  const base = `${targetId}_${uid}`;
  const again = (await myApplications(db, fs, coll, uid)).some((a) => a.targetId === targetId);
  const id = again ? `${base}_${fs.doc(fs.collection(db, appColl(coll))).id}` : base;
  const { leaderUid } = (await fs.getDoc(fs.doc(db, coll, targetId))).data();
  const batch = fs.writeBatch(db);
  batch.set(fs.doc(db, appColl(coll), id), { applicantUid: uid, targetId, status: 'pending', submittedAt: now, updatedAt: now });
  batch.set(...notice(fs, db, leaderUid, `${appColl(coll)}_${id}_received`, 'application.received', appColl(coll), id, 'pending'));
  if (again) batch.set(fs.doc(db, 'applicationSlots', `${coll}_${base}`), { applicantUid: uid, targetId, coll, appId: id });
  await batch.commit();
  return id;
}

export const cancelApplication = (db, fs, coll, appId) =>
  fs.updateDoc(fs.doc(db, appColl(coll), appId), { status: 'cancelled', updatedAt: fs.serverTimestamp() });

export async function myApplications(db, fs, coll, uid) {
  const snap = await fs.getDocs(fs.query(fs.collection(db, appColl(coll)), fs.where('applicantUid', '==', uid)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// One batch: decision, notification and, when accepted, roster entry and mirror.
export async function decide(db, fs, coll, appId, uid, status) {
  const ref = fs.doc(db, appColl(coll), appId);
  const { applicantUid, targetId } = (await fs.getDoc(ref)).data();
  const now = fs.serverTimestamp();
  const batch = fs.writeBatch(db);
  batch.update(ref, { status, decidedBy: uid, decidedAt: now, updatedAt: now });
  batch.set(fs.doc(db, 'users', applicantUid, 'notifications', `${appColl(coll)}_${appId}`),
    { type: 'application.decision', refColl: appColl(coll), refId: appId, status, read: false, createdAt: now });
  if (status === 'accepted') {
    batch.set(fs.doc(db, coll, targetId, 'members', applicantUid), { uid: applicantUid, role: 'member', joinedAt: now });
    batch.set(fs.doc(db, 'users', applicantUid, 'memberships', `${coll}_${targetId}`), { targetColl: coll, targetId, joinedAt: now });
  }
  await batch.commit();
}

// Leaving or removal: history is kept and the player may apply again.
export async function endMembership(db, fs, coll, appId, uid) {
  const ref = fs.doc(db, appColl(coll), appId);
  const { status, updatedAt, ...app } = (await fs.getDoc(ref)).data();
  const now = fs.serverTimestamp();
  const left = uid === app.applicantUid;
  const to = left ? (await fs.getDoc(fs.doc(db, coll, app.targetId))).data().leaderUid : app.applicantUid;
  const batch = fs.writeBatch(db);
  batch.set(...notice(fs, db, to, `${appColl(coll)}_${appId}_ended`, 'membership.ended', appColl(coll), appId, left ? 'left' : 'removed'));
  batch.update(ref, { status: 'ended', endedBy: uid, endedAt: now, updatedAt: now });
  batch.set(fs.doc(ref, 'history', String(app.decidedAt.toMillis())), { ...app, endedBy: uid, endedAt: now });
  batch.delete(fs.doc(db, coll, app.targetId, 'members', app.applicantUid));
  batch.delete(fs.doc(db, 'users', app.applicantUid, 'memberships', `${coll}_${app.targetId}`));
  await batch.commit();
}

// The rules only allow this query when it is filtered to the applicant.
export async function myHistory(db, fs, coll, appId, uid) {
  const snap = await fs.getDocs(fs.query(fs.collection(db, appColl(coll), appId, 'history'), fs.where('applicantUid', '==', uid)));
  return snap.docs.map((d) => d.data());
}
