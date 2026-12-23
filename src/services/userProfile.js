import { getDb } from '../firebase/app.js';

// Profile storage in Firestore is OFF in Phase 1: the Firestore rules are
// deny-by-default, so any write would be rejected. Flip this only after real,
// tested security rules exist.
export const PROFILE_SYNC_ENABLED = false;

// Builds the public-facing profile shape from a Firebase Auth user.
// SECURITY: there is intentionally no role / admin / super-admin field here.
// Roles must be assigned from a trusted server environment (for example custom
// claims set with the Admin SDK) and enforced by Firestore Security Rules.
// Never trust a role value that comes from the browser.
export function buildProfile(user) {
  if (!user) return null;
  const provider = user.providerData?.[0]?.providerId;
  return {
    uid: user.uid,
    displayName: user.displayName || (user.email ? user.email.split('@')[0] : 'Player'),
    email: user.email || null,
    photoURL: user.photoURL || null,
    signInMethod: provider === 'google.com' ? 'Google' : provider === 'password' ? 'Email & password' : 'Unknown',
  };
}

// Creates or updates users/{uid}. A no-op until PROFILE_SYNC_ENABLED is true.
// First write creates the document WITH createdAt; later writes only change
// displayName/photoURL/updatedAt, so createdAt is preserved (the proposed rules
// reject any change to it). Names are trimmed to the 40-character rule limit
// and only https photo URLs are stored.
export async function ensureUserProfile(user) {
  if (!PROFILE_SYNC_ENABLED || !user) return null;
  const db = await getDb();
  if (!db) return null;
  const { doc, getDoc, serverTimestamp, setDoc, updateDoc } = await import('firebase/firestore');
  const { uid, displayName, photoURL } = buildProfile(user);
  const ref = doc(db, 'users', uid);
  const safeName = String(displayName || 'Player').trim().slice(0, 40) || 'Player';
  const safePhoto = typeof photoURL === 'string' && /^https:\/\//.test(photoURL) && photoURL.length <= 2048 ? photoURL : null;
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      displayName: safeName,
      photoURL: safePhoto,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    await updateDoc(ref, { displayName: safeName, photoURL: safePhoto, updatedAt: serverTimestamp() });
  }
  return uid;
}
