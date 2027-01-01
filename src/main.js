import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/polish.css';
import './utils/sound.js';

import { NAV_ITEMS } from './data/navigation.js';
import { createRouter } from './router.js';
import { createNavbar } from './components/navbar.js';
import { createFooter } from './components/footer.js';
import { initAuth, subscribeAuth } from './services/auth.js';
import { initFavorites } from './services/favorites.js';
import { renderHome } from './pages/home.js';
import { renderSensitivityCards } from './pages/sensitivityCards.js';
import { renderPlayerProfiles, renderSection } from './pages/section.js';
import { LISTINGS_ENABLED, renderListings } from './pages/listings.js';
import { renderNotifications } from './pages/notifications.js';
import { renderModeration } from './pages/moderation.js';
import { renderError, renderNotFound } from './pages/notFound.js';

const routes = new Map();
for (const item of NAV_ITEMS) {
  let render;
  if (item.id === 'home') render = () => renderHome();
  else if (item.id === 'sensitivity-cards') render = (ctx) => renderSensitivityCards(ctx);
  else if (item.id === 'player-profiles') render = ({ query }) => renderPlayerProfiles(item, query);
  else if (LISTINGS_ENABLED && item.id === 'find-a-team') render = ({ query }) => renderListings(item, 'teams', query);
  else if (LISTINGS_ENABLED && item.id === 'guild-hub') render = ({ query }) => renderListings(item, 'guilds', query);
  else if (LISTINGS_ENABLED && item.id === 'notification-center') render = () => renderNotifications(item);
  else render = () => renderSection(item);
  routes.set(item.path, { path: item.path, title: item.label, render });
}

// Staff screen, not one of the public sections; off with the other unpublished features.
if (LISTINGS_ENABLED) routes.set('/moderation', { path: '/moderation', title: 'Moderation', render: ({ query }) => renderModeration(query) });

createNavbar(document.getElementById('site-header'));
createFooter(document.getElementById('site-footer'));

const router = createRouter({
  outlet: document.getElementById('app'),
  routes,
  renderNotFound,
  renderError,
});

// The skip link must not change the hash route.
document.querySelector('[data-skip]')?.addEventListener('click', (event) => {
  event.preventDefault();
  document.getElementById('app').focus();
});

// Re-render the Player Profiles page when sign-in state changes.
// Only a change of account redraws; redrawing on every auth update (such as the
// display name arriving after sign-up) would wipe what the user is typing.
let account = null;
subscribeAuth(({ status, user, profile }) => {
  const next = `${status}:${user?.uid}`;
  if (next === account) {
    document.querySelectorAll('[data-account-name]').forEach((el) => { el.textContent = profile?.displayName; });
    return;
  }
  account = next;
  if (['/player-profiles', '/find-a-team', '/guild-hub', '/notification-center', '/moderation'].includes(router.current()?.path)) router.rerender({ keepScroll: true });
});

initFavorites();
initAuth();
