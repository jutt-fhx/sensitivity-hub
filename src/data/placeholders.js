// PLACEHOLDER DATA ONLY.
// Nothing in this file is real. It exists so layouts can be reviewed before
// Firestore is connected. Every value is empty (null) or an obvious
// "placeholder" label. No statistics, users, or activity are invented.

// Device brands are used for browsing only. Counts are intentionally absent.
export const DEVICE_BRANDS = [
  { id: 'samsung', name: 'Samsung' },
  { id: 'xiaomi', name: 'Xiaomi' },
  { id: 'redmi', name: 'Redmi' },
  { id: 'poco', name: 'POCO' },
  { id: 'realme', name: 'Realme' },
  { id: 'oppo', name: 'OPPO' },
  { id: 'vivo', name: 'Vivo' },
  { id: 'infinix', name: 'Infinix' },
  { id: 'tecno', name: 'Tecno' },
  { id: 'oneplus', name: 'OnePlus' },
  { id: 'apple', name: 'Apple' },
  { id: 'motorola', name: 'Motorola' },
];

const emptySensitivity = () => ({
  general: null,
  redDot: null,
  scope2x: null,
  scope4x: null,
  sniper: null,
  freeLook: null,
});

export const PLACEHOLDER_CARDS = [
  { id: 'placeholder-a', placeholder: true, brand: 'Sample Brand', model: 'Sample Device A', image: null, ram: null, androidVersion: null, dpi: null, sensitivity: emptySensitivity(), updatedAt: null, verified: false },
  { id: 'placeholder-b', placeholder: true, brand: 'Sample Brand', model: 'Sample Device B', image: null, ram: null, androidVersion: null, dpi: null, sensitivity: emptySensitivity(), updatedAt: null, verified: false },
  { id: 'placeholder-c', placeholder: true, brand: 'Sample Brand', model: 'Sample Device C', image: null, ram: null, androidVersion: null, dpi: null, sensitivity: emptySensitivity(), updatedAt: null, verified: false },
];

export const PLACEHOLDER_STATS = [
  { id: 'cards', label: 'Sensitivity Cards' },
  { id: 'players', label: 'Community Members' },
  { id: 'teams', label: 'Teams' },
  { id: 'guilds', label: 'Guilds' },
  { id: 'tournaments', label: 'Tournaments' },
];

export const PLACEHOLDER_TEAMS = [
  { id: 'team-1', title: 'Featured Team 1', text: 'Team name, region, and recruiting status will appear here.' },
  { id: 'team-2', title: 'Featured Team 2', text: 'Team name, region, and recruiting status will appear here.' },
];

export const PLACEHOLDER_GUILDS = [
  { id: 'guild-1', title: 'Featured Guild 1', text: 'Guild name, region, and member info will appear here.' },
  { id: 'guild-2', title: 'Featured Guild 2', text: 'Guild name, region, and member info will appear here.' },
];

export const PLACEHOLDER_TOURNAMENTS = [
  { id: 'tour-1', title: 'Tournament Placeholder 1', text: 'Date, format, and registration details will appear here.' },
  { id: 'tour-2', title: 'Tournament Placeholder 2', text: 'Date, format, and registration details will appear here.' },
  { id: 'tour-3', title: 'Tournament Placeholder 3', text: 'Date, format, and registration details will appear here.' },
];

export const PLACEHOLDER_NEWS = [
  { id: 'news-1', title: 'News Headline Placeholder 1', text: 'A short summary of the latest Free Fire news will appear here.' },
  { id: 'news-2', title: 'News Headline Placeholder 2', text: 'A short summary of the latest Free Fire news will appear here.' },
  { id: 'news-3', title: 'News Headline Placeholder 3', text: 'A short summary of the latest Free Fire news will appear here.' },
];
