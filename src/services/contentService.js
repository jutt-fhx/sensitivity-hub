import {
  PLACEHOLDER_CARDS,
  PLACEHOLDER_GUILDS,
  PLACEHOLDER_NEWS,
  PLACEHOLDER_STATS,
  PLACEHOLDER_TEAMS,
  PLACEHOLDER_TOURNAMENTS,
} from '../data/placeholders.js';

// Content access layer. Today every function returns clearly-marked placeholder
// data. When Firestore is connected (with real security rules), only this file
// needs to change: pages already await these calls and show skeletons meanwhile.
// Every result carries `isPlaceholder` so the UI can label it honestly.

const result = (items) => Promise.resolve({ items, isPlaceholder: true });

export function getSensitivityCards(kind = 'featured') {
  const cards = [...PLACEHOLDER_CARDS];
  if (kind === 'latest') cards.reverse();
  if (kind === 'popular') cards.push(cards.shift());
  return result(cards.map((card) => ({ ...card, id: `${kind}-${card.id}` })));
}

export const getCommunityStats = () => result(PLACEHOLDER_STATS);
export const getFeaturedTeams = () => result(PLACEHOLDER_TEAMS);
export const getFeaturedGuilds = () => result(PLACEHOLDER_GUILDS);
export const getUpcomingTournaments = () => result(PLACEHOLDER_TOURNAMENTS);
export const getLatestNews = () => result(PLACEHOLDER_NEWS);
