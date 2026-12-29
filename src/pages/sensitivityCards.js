import { h, href } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { pageHeader } from '../components/layout.js';
import { sensitivityCard } from '../components/sensitivityCard.js';
import { emptyState } from '../components/emptyState.js';
import { skeletonGrid } from '../components/skeleton.js';
import { DEVICE_BRANDS } from '../data/placeholders.js';
import { getSensitivityCards } from '../services/contentService.js';

// Library of ready-made sensitivity cards. This is NOT a generator: it only
// lists stored cards and lets people copy their values.
export function renderSensitivityCards({ query }) {
  const q = (query.get('q') || '').trim();
  const brandId = query.get('brand') || '';
  const brand = DEVICE_BRANDS.find((b) => b.id === brandId);

  const input = h('input', { type: 'search', name: 'q', value: q, placeholder: 'Search by brand or device model…', autocomplete: 'off', 'aria-label': 'Search sensitivity cards' });
  const form = h(
    'form',
    {
      class: 'search',
      role: 'search',
      onSubmit: (event) => {
        event.preventDefault();
        const params = new URLSearchParams();
        if (input.value.trim()) params.set('q', input.value.trim());
        if (brand) params.set('brand', brand.id);
        const qs = params.toString();
        window.location.hash = `/sensitivity-cards${qs ? `?${qs}` : ''}`;
      },
    },
    icon('search', 20),
    input,
    h('button', { class: 'btn btn--primary', type: 'submit' }, 'Search'),
  );

  const chips = h('div', { class: 'chip-row', role: 'group', 'aria-label': 'Filter by device brand' },
    h('a', { class: 'chip', href: href('/sensitivity-cards'), 'aria-current': brand ? null : 'true' }, 'All brands'),
    DEVICE_BRANDS.map((b) => h('a', { class: 'chip', href: href(`/sensitivity-cards?brand=${b.id}`), 'aria-current': b.id === brandId ? 'true' : null }, b.name)),
  );

  const results = h('div', { 'aria-live': 'polite' });
  results.replaceChildren(skeletonGrid(6));

  getSensitivityCards('latest').then(
    ({ items, isPlaceholder }) => {
      const needle = q.toLowerCase();
      const matches = items.filter((card) => {
        const text = `${card.brand} ${card.model}`.toLowerCase();
        const brandOk = !brand || card.brandId === brand.id || card.brand.toLowerCase() === brand.name.toLowerCase();
        return brandOk && (!needle || text.includes(needle));
      });
      if (!matches.length) {
        const filtered = q || brand;
        results.replaceChildren(emptyState({
          iconName: 'sliders',
          title: filtered ? 'No sensitivity cards found' : 'No sensitivity cards yet',
          text: filtered
            ? 'No cards match your search yet. Try a different brand or model, or clear the search.'
            : 'The sensitivity card library is empty for now. Cards will appear here once they are added.',
          actions: filtered ? [{ label: 'Clear search', href: href('/sensitivity-cards'), variant: 'ghost' }] : [],
        }));
        return;
      }
      results.replaceChildren(
        isPlaceholder ? h('p', { class: 'notice notice--inline' }, 'These are layout previews with placeholder data. No real sensitivity values are shown.') : '',
        h('div', { class: 'grid grid--card' }, matches.map(sensitivityCard)),
      );
    },
    () => results.replaceChildren(emptyState({ iconName: 'inbox', title: 'Could not load cards', text: 'Something went wrong while loading. Please refresh and try again.' })),
  );

  return h(
    'div',
    { class: 'page-enter' },
    pageHeader({
      kicker: 'Library',
      title: 'Sensitivity Cards',
      text: 'Ready-made sensitivity cards for popular devices. Find your device, then copy each value or the whole card.',
    }),
    h('div', { class: 'container page-body' },
      h('div', { class: 'toolbar' }, form, chips),
      results,
    ),
  );
}
