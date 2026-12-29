import {
  PLACEHOLDER_CARDS,
  PLACEHOLDER_GUILDS,
  PLACEHOLDER_NEWS,
  PLACEHOLDER_STATS,
  PLACEHOLDER_TEAMS,
  PLACEHOLDER_TOURNAMENTS,
} from '../data/placeholders.js';
import { getDb } from '../firebase/app.js';
import { isUnavailable, selectCards, toCard, toEntry } from '../data/mapping.js';

// Content access layer. Today every function returns clearly-marked placeholder
// data. When Firestore is connected (with real security rules), only this file
// needs to change: pages already await these calls and show skeletons meanwhile.
// Every result carries `isPlaceholder` so the UI can label it honestly.

const result = (items) => Promise.resolve({ items, isPlaceholder: true });

// Returns published documents, or null when the database is not available yet.
// Reads at most 200 documents; paging is still to be built.
export async function getPublished(name, map = toEntry) {
  const db = await getDb();
  if (!db) return null;
  const { collection, getDocs, limit, query, where } = await import('firebase/firestore');
  try {
    const snap = await getDocs(query(collection(db, name), where('status', '==', 'published'), limit(200)));
    return snap.docs.map((doc) => map(doc.id, doc.data()));
  } catch (error) {
    if (isUnavailable(error)) return null;
    throw error;
  }
}

export async function getSensitivityCards(kind = 'featured') {
  const live = await getPublished('sensitivityCards', toCard);
  if (live) return { items: selectCards(live, kind), isPlaceholder: false };
  return result(PLACEHOLDER_CARDS.map((card) => ({ ...card, id: `${kind}-${card.id}` })));
}

export const getCommunityStats = () => result(PLACEHOLDER_STATS);
export const getFeaturedTeams = () => result(PLACEHOLDER_TEAMS);
export const getFeaturedGuilds = () => result(PLACEHOLDER_GUILDS);
export const getUpcomingTournaments = () => result(PLACEHOLDER_TOURNAMENTS);
export const getLatestNews = () => result(PLACEHOLDER_NEWS);
