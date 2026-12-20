export const SITE_NAME = 'Free Fire Community Hub';

// The 15 approved sections. `primary` items appear directly in the top bar;
// the rest live under "Explore" (desktop) and in the mobile drawer.
export const NAV_ITEMS = [
  { id: 'home', path: '/', label: 'Home', icon: 'home', primary: true, blurb: 'Your starting point for everything in the hub.' },
  { id: 'sensitivity-cards', path: '/sensitivity-cards', label: 'Sensitivity Cards', icon: 'sliders', primary: true, blurb: 'A library of ready-made sensitivity cards, organized by device.' },
  { id: 'find-a-team', path: '/find-a-team', label: 'Find a Team', icon: 'users', primary: true, blurb: 'Browse team listings and find players to squad up with.' },
  { id: 'tournaments', path: '/tournaments', label: 'Tournaments', icon: 'trophy', primary: true, blurb: 'Upcoming and past community tournaments in one place.' },
  { id: 'guild-hub', path: '/guild-hub', label: 'Guild Hub', icon: 'shield', primary: true, blurb: 'Discover guilds and see what they are about.' },
  { id: 'character-combos', path: '/character-combos', label: 'Character Combos', icon: 'bolt', blurb: 'Character pairings shared by the community.' },
  { id: 'free-fire-glitches', path: '/free-fire-glitches', label: 'Free Fire Glitches', icon: 'bug', blurb: 'A reference of known in-game glitches.' },
  { id: 'news-updates', path: '/news-updates', label: 'Free Fire News & Updates', icon: 'news', blurb: 'Latest Free Fire news and update announcements.' },
  { id: 'player-profiles', path: '/player-profiles', label: 'Player Profiles', icon: 'user', blurb: 'Community member profiles.' },
  { id: 'character-library', path: '/character-library', label: 'Character Library', icon: 'character', blurb: 'A reference library of Free Fire characters.' },
  { id: 'weapon-library', path: '/weapon-library', label: 'Weapon Library', icon: 'crosshair', blurb: 'A reference library of Free Fire weapons.' },
  { id: 'map-information', path: '/map-information', label: 'Map Information', icon: 'map', blurb: 'Reference information for Free Fire maps.' },
  { id: 'event-calendar', path: '/event-calendar', label: 'Event Calendar', icon: 'calendar', blurb: 'A calendar of upcoming community and in-game events.' },
  { id: 'global-search', path: '/global-search', label: 'Global Search', icon: 'search', blurb: 'Search across every section of the hub.' },
  { id: 'notification-center', path: '/notification-center', label: 'Notification Center', icon: 'bell', blurb: 'Your notifications in one place.' },
];

export const getNavItem = (id) => NAV_ITEMS.find((item) => item.id === id);
