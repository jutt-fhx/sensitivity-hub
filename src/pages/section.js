import { h, href } from '../utils/dom.js';
import { pageHeader } from '../components/layout.js';
import { emptyState } from '../components/emptyState.js';
import { getPublished } from '../services/contentService.js';
import { PROFILE_SYNC_ENABLED } from '../services/userProfile.js';
import { profileForm } from '../components/profileForm.js';
import { EMULATORS } from '../firebase/app.js';
import { getAuthState } from '../services/auth.js';
import { openAuthModal } from '../components/authModal.js';
import { loadPublicProfiles } from './profiles.js';

// Per-section empty-state wording. Sections not listed here use the default.
const COPY = {
  'find-a-team': ['No team listings yet', 'Team listings will appear here in a later phase.'],
  tournaments: ['No tournaments yet', 'Tournaments will be listed here in a later phase.'],
  'guild-hub': ['No guilds yet', 'Guilds will be listed here in a later phase.'],
  'character-combos': ['No character combos yet', 'Character combos will appear here in a later phase.'],
  'free-fire-glitches': ['No glitches listed yet', 'The glitch reference will appear here in a later phase.'],
  'news-updates': ['No news yet', 'News and update posts will appear here in a later phase.'],
  'character-library': ['The character library is empty', 'Characters will be added in a later phase.'],
  'weapon-library': ['The weapon library is empty', 'Weapons will be added in a later phase.'],
  'map-information': ['No map information yet', 'Map details will be added in a later phase.'],
  'event-calendar': ['No events scheduled', 'Events will appear on the calendar in a later phase.'],
  'global-search': ['Global search is coming soon', 'Search across every section will be available in a later phase. For now, use the sensitivity card search on the Home page.'],
  'notification-center': ['You have no notifications', 'Notifications will show up here in a later phase.'],
};

// Sections that list published documents from one collection.
const SOURCES = {
  'find-a-team': 'teams', 'guild-hub': 'guilds', tournaments: 'tournaments', 'character-combos': 'characterCombos',
  'free-fire-glitches': 'glitches', 'news-updates': 'news', 'character-library': 'characters',
  'weapon-library': 'weapons', 'map-information': 'maps', 'event-calendar': 'events',
};

// Replaces the empty state only when there is something real to show.
function loadEntries(body, name) {
  getPublished(name).then(
    (items) => {
      if (!items?.length) return;
      body.replaceChildren(h('div', { class: 'grid grid--3' }, items.map((item) =>
        h('article', { class: 'card' },
          h('h2', { class: 'card__title' }, item.title),
          item.text ? h('p', { class: 'card__text' }, item.text) : ''))));
    },
    () => body.replaceChildren(h('p', { class: 'notice' }, 'This section could not be loaded. Please try again later.')),
  );
}

// Generic, well-designed placeholder page for sections built in later phases.
export function renderSection(item) {
  const page = buildSection(item);
  if (SOURCES[item.id]) loadEntries(page.querySelector('.page-body'), SOURCES[item.id]);
  return page;
}

function buildSection(item) {
  const [title, text] = COPY[item.id] || ['Coming in a later phase', 'This section is part of the plan and will be built in a later phase.'];
  return h(
    'div',
    { class: 'page-enter' },
    pageHeader({ kicker: 'Coming soon', title: item.label, text: item.blurb }),
    h('div', { class: 'container page-body' },
      emptyState({
        iconName: item.icon,
        title,
        text,
        actions: [{ label: 'Back to Home', href: href('/'), variant: 'ghost' }],
      }),
    ),
  );
}

// Player Profiles shows the signed-in account's basic details (the profile
// foundation) above the placeholder for the future community directory.
export function renderPlayerProfiles(item, query) {
  const page = renderSection(item);
  const body = page.querySelector('.page-body');
  const id = query.get('id');
  if (EMULATORS) {
    // Public browsing, switched off with the rest until rules are published.
    page.querySelector('.kicker').textContent = 'Community';
    const directory = h('div', { class: 'stack' });
    body.replaceChildren(directory);
    loadPublicProfiles(directory, id).catch(() => directory.replaceChildren(h('p', { class: 'notice' }, 'Profiles could not be loaded.')));
    if (id) return page;
  }
  const { status, profile, user } = getAuthState();

  const account = h('div', { class: 'card', style: 'margin-bottom:22px' });
  if (status === 'signed-in' && profile) {
    account.append(
      h('p', { class: 'kicker' }, 'Your account'),
      h('h2', { class: 'card__title', 'data-account-name': true }, profile.displayName),
      h('p', { class: 'card__text' }, profile.email || 'No email on this account'),
      h('p', { class: 'card__text' }, `Signed in with ${profile.signInMethod}`),
    );
  } else if (status === 'unconfigured') {
    account.append(h('p', { class: 'card__text' }, 'Sign-in is not available until Firebase is configured.'));
  } else if (status === 'loading') {
    account.append(h('p', { class: 'card__text' }, 'Checking your sign-in status…'));
  } else {
    account.append(
      h('p', { class: 'card__text' }, 'Sign in to see your account here.'),
      h('div', { style: 'margin-top:14px' }, h('button', { class: 'btn btn--primary btn--sm', type: 'button', onClick: () => openAuthModal('login') }, 'Sign in')),
    );
  }
  body.prepend(account);
  // Hidden until the owner publishes rules and switches profile storage on.
  if ((PROFILE_SYNC_ENABLED || EMULATORS) && status === 'signed-in') account.after(profileForm(user.uid));
  return page;
}
