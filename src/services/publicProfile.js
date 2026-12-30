// The signed-in player's own public profile. `fs` is the 'firebase/firestore' module.
export const PROFILE_FIELDS = [
  ['nickname', 'Nickname', 30], ['gameUid', 'Game UID', 20], ['favoriteCharacter', 'Favorite character', 40],
  ['preferredMode', 'Preferred mode', 40], ['introduction', 'Introduction', 500],
];

export async function loadProfile(db, fs, uid) {
  return (await fs.getDoc(fs.doc(db, 'publicProfiles', uid))).data() ?? null;
}

// How a player is named to others. Without a public profile there is nothing to
// show: exactly 'Player', never any part of the account ID.
export async function playerName(db, fs, uid) {
  return (await loadProfile(db, fs, uid))?.nickname || 'Player';
}

export async function saveProfile(db, fs, uid, input) {
  const old = await loadProfile(db, fs, uid);
  const body = {};
  for (const [key, label, max] of PROFILE_FIELDS) {
    const value = String(input[key] ?? '').trim();
    if (value.length > max) throw new Error(`${label} must be ${max} characters or fewer.`);
    if (value) body[key] = value;
  }
  if (!body.nickname) throw new Error('Nickname is required.');
  if (old?.photoURL) body.photoURL = old.photoURL;
  const now = fs.serverTimestamp();
  await fs.setDoc(fs.doc(db, 'publicProfiles', uid), { ...body, createdAt: old?.createdAt ?? now, updatedAt: now });
}
