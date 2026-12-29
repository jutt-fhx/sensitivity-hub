// Staff card saving. A card with the same identity is updated and gets a new
// version; it is never created twice. `fs` is the 'firebase/firestore' module.
import { brandKey, cardKey } from '../data/cardIdentity.js';

// Pass `cardId` to edit a specific card, including its identity fields.
export async function saveCard(db, fs, input, uid, cardId) {
  // A save that loses a race is refused by the rules (version already exists),
  // so read again and retry. Real permission errors surface after 5 attempts.
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await attemptSave(db, fs, input, uid, cardId);
    } catch (error) {
      if (error.code !== 'permission-denied' || attempt === 5) throw error;
    }
  }
}

async function attemptSave(db, fs, input, uid, cardId) {
  const { collection, doc, getDoc, getDocs, writeBatch, serverTimestamp } = fs;
  const key = cardKey(input);
  // Compare every card: stored brand IDs may be formatted differently.
  const all = (await getDocs(collection(db, 'sensitivityCards'))).docs;
  const matches = all.filter((d) => cardKey(d.data()) === key);
  if (matches.length > 1) throw new Error(`Duplicate cards already exist: ${matches.map((d) => d.id).join(', ')}`);
  if (cardId) {
    if (!all.some((d) => d.id === cardId)) throw new Error('Card not found.');
    if (matches[0] && matches[0].id !== cardId) throw new Error(`Another card already has this identity: ${matches[0].id}`);
  }

  // A renamed card may still occupy this key as its ID; never overwrite it.
  const taken = new Set(all.map((d) => d.id));
  let freeId = key;
  for (let n = 2; taken.has(freeId); n += 1) freeId = `${key}|${n}`;
  const ref = doc(db, 'sensitivityCards', cardId ?? matches[0]?.id ?? freeId);

  // Versions are read BEFORE the card, so any later save collides and retries.
  const history = await getDocs(collection(ref, 'versions'));
  const version = Math.max(0, ...history.docs.map((d) => d.data().version)) + 1;
  const old = (await getDoc(ref)).data();

  const now = serverTimestamp();
  const body = {
    ...old, ...input, brandId: brandKey(input.brandId),
    createdAt: old?.createdAt ?? now, createdBy: old?.createdBy ?? uid,
    updatedAt: now, updatedBy: uid,
  };
  const batch = writeBatch(db);
  batch.set(ref, body);
  batch.set(doc(ref, 'versions', `v${version}`), { version, snapshot: body, createdAt: now, createdBy: uid });
  await batch.commit();
  return { id: ref.id, version, created: !old };
}
