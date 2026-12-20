import { h, href } from '../utils/dom.js';
import { pageHeader } from '../components/layout.js';
import { emptyState } from '../components/emptyState.js';
import { getAuthState } from '../services/auth.js';
import { openAuthModal } from '../components/authModal.js';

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

// Generic, well-designed placeholder page for sections built in later phases.
export function renderSection(item) {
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
export function renderPlayerProfiles(item) {
  const page = renderSection(item);
  const body = page.querySelector('.page-body');
  const { status, profile } = getAuthState();

  const account = h('div', { class: 'card', style: 'margin-bottom:22px' });
  if (status === 'signed-in' && profile) {
    account.append(
      h('p', { class: 'kicker' }, 'Your account'),
      h('h2', { class: 'card__title' }, profile.displayName),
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
  return page;
}
