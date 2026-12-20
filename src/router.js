import { SITE_NAME } from './data/navigation.js';

// Hash-based router (#/path?query). Works on GitHub Pages without any server
// rewrite rules and survives page refreshes and direct links.
function parseHash() {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [rawPath, rawQuery = ''] = raw.split('?');
  let path = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return { path, query: new URLSearchParams(rawQuery) };
}

export function createRouter({ outlet, routes, renderNotFound, renderError }) {
  let current = null;

  function render({ keepScroll = false } = {}) {
    const { path, query } = parseHash();
    const route = routes.get(path) || null;
    current = route;

    let view;
    try {
      view = route ? route.render({ query }) : renderNotFound({ path });
    } catch (error) {
      console.error(error);
      view = renderError();
    }

    outlet.replaceChildren(view);
    document.title = route
      ? route.path === '/' ? SITE_NAME : `${route.title} · ${SITE_NAME}`
      : `Page not found · ${SITE_NAME}`;
    if (!keepScroll) {
      window.scrollTo({ top: 0 });
      outlet.focus({ preventScroll: true });
    }
    window.dispatchEvent(new CustomEvent('route:change', { detail: { path, matched: Boolean(route) } }));
  }

  window.addEventListener('hashchange', () => render());
  render();

  return {
    rerender: (options) => render(options),
    current: () => current,
  };
}
