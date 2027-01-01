import { h, href } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { band, placeholderCard } from '../components/layout.js';
import { sensitivityCard } from '../components/sensitivityCard.js';
import { skeletonGrid } from '../components/skeleton.js';
import { DEVICE_BRANDS } from '../data/placeholders.js';
import {
  getCommunityStats,
  getFeaturedGuilds,
  getFeaturedTeams,
  getLatestNews,
  getSensitivityCards,
  getUpcomingTournaments,
} from '../services/contentService.js';

// Fills `host` once `loader` resolves. Shows a skeleton meanwhile and an
// error message if loading fails.
function loadInto(host, loader, renderItems, skeletonCount = 3) {
  host.replaceChildren(skeletonGrid(skeletonCount));
  loader().then(
    ({ items }) => host.replaceChildren(renderItems(items)),
    () => host.replaceChildren(h('p', { class: 'notice' }, 'This section could not be loaded. Please try again later.')),
  );
}

const placeholderGrid = (items, className = 'grid grid--3') =>
  h('div', { class: className }, items.map((item) => placeholderCard(item)));

function cardSection(kicker, title, kind) {
  const host = h('div');
  loadInto(host, () => getSensitivityCards(kind), (items) => (items.length
    ? h('div', { class: 'grid grid--card' }, items.slice(0, 6).map(sensitivityCard))
    : h('p', { class: 'notice' }, 'No cards here yet.')));
  return band({ kicker, title, action: { label: 'View all cards', href: href('/sensitivity-cards') } }, host);
}

export function renderHome() {
  const input = h('input', { type: 'search', name: 'q', placeholder: 'Search by brand or device model…', autocomplete: 'off', 'aria-label': 'Search sensitivity cards' });
  const form = h(
    'form',
    {
      class: 'search hero__search',
      role: 'search',
      onSubmit: (event) => {
        event.preventDefault();
        const q = input.value.trim();
        window.location.hash = q ? `/sensitivity-cards?q=${encodeURIComponent(q)}` : '/sensitivity-cards';
      },
    },
    icon('search', 20),
    input,
    h('button', { class: 'btn btn--primary', type: 'submit' }, 'Search'),
  );

  const brandHost = h('div', { class: 'brand-grid' }, DEVICE_BRANDS.map((brand) =>
    h('a', { class: 'brand-chip', href: href(`/sensitivity-cards?brand=${brand.id}`) }, brand.name),
  ));

  const statsHost = h('div');
  loadInto(statsHost, getCommunityStats, (items) =>
    h('div', { class: 'grid grid--stats' }, items.map((stat) =>
      h('div', { class: 'card stat-card' },
        h('div', { class: 'stat-card__value', 'aria-label': 'Not available yet' }, '—'),
        h('div', { class: 'stat-card__label' }, stat.label),
        h('span', { class: 'tag tag--ph' }, 'Placeholder'),
      ),
    )),
  5);

  const teamsHost = h('div');
  loadInto(teamsHost, getFeaturedTeams, (items) => placeholderGrid(items, 'grid grid--2'), 2);
  const guildsHost = h('div');
  loadInto(guildsHost, getFeaturedGuilds, (items) => placeholderGrid(items, 'grid grid--2'), 2);
  const toursHost = h('div');
  loadInto(toursHost, getUpcomingTournaments, (items) => placeholderGrid(items));
  const newsHost = h('div');
  loadInto(newsHost, getLatestNews, (items) => placeholderGrid(items));

  return h(
    'div',
    { class: 'page-enter' },
    h('section', { class: 'hero' },
      h('div', { class: 'container hero__inner' },
        h('div', { class: 'hero__brand-wrap' }, h('img', { class: 'hero__brand-logo', src: '/jutt-fhx-logo.webp', alt: 'JUTT FHX Sensitivity System' }), h('p', { class: 'kicker' }, 'JUTT FHX presents · Free Fire Community Hub')),
        h('h1', { class: 'hero__title' }, 'Your Free Fire ', h('em', {}, 'community'), ' headquarters'),
        h('p', { class: 'hero__text' }, 'Ready-made sensitivity cards by device, plus teams, guilds, tournaments and news, all in one fast, clean hub.'),
        form,
        h('p', { class: 'hero__hint' }, icon('shield', 15), ' Community-first · Device-focused · Built for players'),
      ),
    ),
    band({ kicker: 'Browse', title: 'Browse by device brand' }, brandHost),
    cardSection('Featured', 'Featured sensitivity cards', 'featured'),
    cardSection('New', 'Latest sensitivity cards', 'latest'),
    cardSection('Trending', 'Popular sensitivity cards', 'popular'),
    band({ kicker: 'Community', title: 'Community statistics' },
      h('p', { class: 'notice notice--inline' }, 'Real numbers will appear here once the community database is connected. Nothing below is a real statistic.'),
      statsHost,
    ),
    band({ kicker: 'Squad up', title: 'Featured teams', action: { label: 'Find a team', href: href('/find-a-team') } }, teamsHost),
    band({ kicker: 'Join', title: 'Featured guilds', action: { label: 'Guild Hub', href: href('/guild-hub') } }, guildsHost),
    band({ kicker: 'Compete', title: 'Upcoming tournaments', action: { label: 'All tournaments', href: href('/tournaments') } }, toursHost),
    band({ kicker: 'Stay updated', title: 'Latest Free Fire news', action: { label: 'All news', href: href('/news-updates') } }, newsHost),
  );
}
