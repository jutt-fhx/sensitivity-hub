import { EMULATORS, getDb } from '../firebase/app.js';
import { getAuthState, subscribeAuth } from './auth.js';

// Persistent favorites live in the signed-in user's own subcollection:
//   users/{uid}/favorites/{cardId}   ->   { cardId, createdAt }
// The document ID is the card ID, so a user holds at most one favorite per
// card, and the security rules only accept published cards.
//
// OFF until the Firestore rules have been published AND the emulator tests in
// tests/rules pass. While false, the Favorite button keeps its current
// session-only behavior and nothing here touches Firestore.
export const FAVORITES_SYNC_ENABLED = EMULATORS;

let favoriteIds = new Set();
let loadedForUid = null;

const emit = () => window.dispatchEvent(new CustomEvent('favorites:change'));

// A card is saved to Firestore only when sync is on, the visitor is signed in,
// and the card is a real one. Placeholder cards never reach the database.
export function canPersist(card) {
  return FAVORITES_SYNC_ENABLED && !card.placeholder && getAuthState().status === 'signed-in';
}

export const isFavorite = (cardId) => favoriteIds.has(cardId);

export async function loadFavorites(uid) {
  const db = await getDb();
  if (!db) return;
  const { collection, getDocs } = await import('firebase/firestore');
  const snapshot = await getDocs(collection(db, 'users', uid, 'favorites'));
  favoriteIds = new Set(snapshot.docs.map((d) => d.id));
  loadedForUid = uid;
  emit();
}

export async function addFavorite(uid, cardId) {
  const db = await getDb();
  if (!db) throw new Error('Firestore is not available.');
  const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');
  await setDoc(doc(db, 'users', uid, 'favorites', cardId), { cardId, createdAt: serverTimestamp() });
  favoriteIds.add(cardId);
  emit();
}

export async function removeFavorite(uid, cardId) {
  const db = await getDb();
  if (!db) throw new Error('Firestore is not available.');
  const { deleteDoc, doc } = await import('firebase/firestore');
  await deleteDoc(doc(db, 'users', uid, 'favorites', cardId));
  favoriteIds.delete(cardId);
  emit();
}

// Keeps the in-memory set in step with sign-in and sign-out, and keeps every
// rendered Favorite button in step with the set.
export function initFavorites() {
  if (!FAVORITES_SYNC_ENABLED) return;

  window.addEventListener('favorites:change', () => {
    document.querySelectorAll('[data-fav-id]').forEach((button) => {
      button.setAttribute('aria-pressed', String(favoriteIds.has(button.dataset.favId)));
    });
  });

  subscribeAuth(({ status, user }) => {
    if (status === 'signed-in' && user) {
      if (loadedForUid !== user.uid) loadFavorites(user.uid).catch((error) => console.error('Could not load favorites', error));
    } else if (status === 'signed-out') {
      favoriteIds = new Set();
      loadedForUid = null;
      emit();
    }
  });
}
