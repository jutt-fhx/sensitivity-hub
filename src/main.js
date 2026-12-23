import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';

import { NAV_ITEMS } from './data/navigation.js';
import { createRouter } from './router.js';
import { createNavbar } from './components/navbar.js';
import { createFooter } from './components/footer.js';
import { initAuth, subscribeAuth } from './services/auth.js';
import { initFavorites } from './services/favorites.js';
import { renderHome } from './pages/home.js';
import { renderSensitivityCards } from './pages/sensitivityCards.js';
import { renderPlayerProfiles, renderSection } from './pages/section.js';
import { renderError, renderNotFound } from './pages/notFound.js';

const routes = new Map();
for (const item of NAV_ITEMS) {
  let render;
  if (item.id === 'home') render = () => renderHome();
  else if (item.id === 'sensitivity-cards') render = (ctx) => renderSensitivityCards(ctx);
  else if (item.id === 'player-profiles') render = () => renderPlayerProfiles(item);
  else render = () => renderSection(item);
  routes.set(item.path, { path: item.path, title: item.label, render });
}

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
subscribeAuth(() => {
  if (router.current()?.path === '/player-profiles') router.rerender({ keepScroll: true });
});

initFavorites();
initAuth();
