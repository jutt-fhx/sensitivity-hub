import { h } from '../utils/dom.js';

// Loading skeleton: a grid of shimmering blocks shown while content loads.
export function skeletonGrid(count = 3, { variant = 'card' } = {}) {
  const grid = h('div', { class: `grid grid--${variant}`, 'aria-busy': 'true', 'aria-label': 'Loading' });
  for (let i = 0; i < count; i += 1) {
    grid.append(
      h(
        'div',
        { class: 'skeleton-card', 'aria-hidden': 'true' },
        h('div', { class: 'skeleton skeleton--thumb' }),
        h('div', { class: 'skeleton skeleton--line' }),
        h('div', { class: 'skeleton skeleton--line skeleton--short' }),
      ),
    );
  }
  return grid;
}
