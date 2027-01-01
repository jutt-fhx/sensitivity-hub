import { h, href } from '../utils/dom.js';
import { icon, logoMark } from '../utils/icons.js';
import { NAV_ITEMS, SITE_NAME } from '../data/navigation.js';
import { getAuthState, logout, subscribeAuth } from '../services/auth.js';
import { openAuthModal } from './authModal.js';
import { showToast } from './toast.js';
import { EMULATORS, getDb } from '../firebase/app.js';
import { myModeration } from '../services/staff.js';
import { isSoundEnabled, setSoundEnabled } from '../utils/sound.js';

const PRIMARY = NAV_ITEMS.filter((item) => item.primary);
const MORE = NAV_ITEMS.filter((item) => !item.primary);

export function createNavbar(host) {
  let currentPath = '/';

  const navLink = (item, className = 'nav-link') =>
    h('a', { class: className, href: href(item.path), dataset: undefined, 'data-path': item.path }, icon(item.icon, 18), h('span', {}, item.label));

  // Explore dropdown (desktop)
  const exploreBtn = h('button', { class: 'nav-link nav-link--btn', type: 'button', 'aria-expanded': 'false', 'aria-haspopup': 'true' }, h('span', {}, 'Explore'), icon('chevron', 16));
  const explorePanel = h('div', { class: 'dropdown__panel', hidden: true }, MORE.map((item) => navLink(item, 'dropdown__link')));
  const explore = h('div', { class: 'dropdown' }, exploreBtn, explorePanel);

  // Auth slot
  const authSlot = h('div', { class: 'nav__auth' });

  // Mobile drawer
  const drawer = h('div', { class: 'drawer', hidden: true, id: 'mobile-drawer' },
    h('div', { class: 'container drawer__inner' }, NAV_ITEMS.map((item) => navLink(item, 'drawer__link'))),
  );
  const menuBtn = h('button', { class: 'icon-btn nav__menu', type: 'button', 'aria-label': 'Open menu', 'aria-expanded': 'false', 'aria-controls': 'mobile-drawer' }, icon('menu', 22));
  const soundBtn = h('button', { class: 'icon-btn sound-toggle', type: 'button', 'aria-pressed': String(isSoundEnabled()), 'aria-label': isSoundEnabled() ? 'Turn interface sounds off' : 'Turn interface sounds on', title: 'Interface sounds' }, icon(isSoundEnabled() ? 'volume' : 'volume-off', 19));
  soundBtn.addEventListener('click', () => {
    const enabled = !isSoundEnabled();
    setSoundEnabled(enabled);
    soundBtn.setAttribute('aria-pressed', String(enabled));
    soundBtn.setAttribute('aria-label', enabled ? 'Turn interface sounds off' : 'Turn interface sounds on');
    soundBtn.replaceChildren(icon(enabled ? 'volume' : 'volume-off', 19));
  });

  function setExplore(open) {
    explorePanel.hidden = !open;
    exploreBtn.setAttribute('aria-expanded', String(open));
  }
  function setDrawer(open) {
    drawer.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menuBtn.replaceChildren(icon(open ? 'x' : 'menu', 22));
  }

  exploreBtn.addEventListener('click', (event) => { event.stopPropagation(); setExplore(explorePanel.hidden); });
  menuBtn.addEventListener('click', () => setDrawer(drawer.hidden));
  document.addEventListener('click', (event) => { if (!explore.contains(event.target)) setExplore(false); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') { setExplore(false); setDrawer(false); } });

  function renderAuth() {
    const { status, profile } = getAuthState();
    authSlot.replaceChildren();
    if (status === 'signed-in' && profile) {
      const initial = (profile.displayName || '?').charAt(0).toUpperCase();
      const menuPanel = h('div', { class: 'dropdown__panel dropdown__panel--right', hidden: true },
        h('div', { class: 'user-menu__who' }, h('strong', {}, profile.displayName), profile.email ? h('span', {}, profile.email) : null),
        h('a', { class: 'dropdown__link', href: href('/player-profiles') }, icon('user', 18), h('span', {}, 'My profile')),
        h('button', {
          class: 'dropdown__link dropdown__link--btn',
          type: 'button',
          onClick: async () => {
            try { await logout(); showToast('Signed out', { type: 'success' }); } catch (error) { showToast('Could not sign out. Try again.', { type: 'error' }); }
          },
        }, icon('logout', 18), h('span', {}, 'Log out')),
      );
      const trigger = h('button', { class: 'avatar', type: 'button', 'aria-label': 'Account menu', 'aria-expanded': 'false', 'aria-haspopup': 'true' },
        profile.photoURL ? h('img', { src: profile.photoURL, alt: '', referrerpolicy: 'no-referrer' }) : initial);
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        menuPanel.hidden = !menuPanel.hidden;
        trigger.setAttribute('aria-expanded', String(!menuPanel.hidden));
      });
      document.addEventListener('click', (event) => { if (!menuPanel.contains(event.target)) menuPanel.hidden = true; });
      authSlot.append(h('div', { class: 'dropdown' }, trigger, menuPanel));
      if (EMULATORS) addModerationLink(menuPanel, profile.uid).catch(() => {});
    } else if (status === 'loading') {
      authSlot.append(h('span', { class: 'skeleton skeleton--pill', 'aria-label': 'Checking sign-in status' }));
    } else {
      authSlot.append(h('button', { class: 'btn btn--primary btn--sm', type: 'button', onClick: () => openAuthModal('login') }, 'Sign in'));
    }
  }

  async function addModerationLink(panel, uid) {
    const db = await getDb();
    const fs = await import('firebase/firestore');
    if ((await myModeration(db, fs, uid)).length) {
      panel.lastElementChild.before(h('a', { class: 'dropdown__link', href: href('/moderation') }, icon('shield', 18), h('span', {}, 'Moderation')));
    }
  }

  function markActive() {
    host.querySelectorAll('[data-path]').forEach((link) => {
      if (link.dataset.path === currentPath) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    exploreBtn.classList.toggle('is-active', MORE.some((item) => item.path === currentPath));
  }

  host.append(
    h('div', { class: 'container nav' },
      h('a', { class: 'brand', href: href('/'), 'aria-label': `${SITE_NAME} home` }, h('img', { class: 'brand__logo', src: '/jutt-fhx-logo.webp', alt: 'JUTT FHX Sensitivity System' }), h('span', { class: 'brand__text' }, 'FF ', h('em', {}, 'COMMUNITY'), ' HUB')),
      h('nav', { class: 'nav__links', 'aria-label': 'Primary' }, PRIMARY.map((item) => navLink(item)), explore),
      h('div', { class: 'nav__actions' },
        h('a', { class: 'icon-btn nav__shortcut', href: href('/global-search'), 'aria-label': 'Global Search', 'data-path': '/global-search' }, icon('search', 20)),
        h('a', { class: 'icon-btn nav__shortcut', href: href('/notification-center'), 'aria-label': 'Notification Center', 'data-path': '/notification-center' }, icon('bell', 20)),
        soundBtn,
        authSlot,
        menuBtn,
      ),
    ),
    drawer,
  );

  renderAuth();
  subscribeAuth(renderAuth);
  window.addEventListener('route:change', (event) => {
    currentPath = event.detail.path;
    setExplore(false);
    setDrawer(false);
    markActive();
  });
}
