import { h } from '../utils/dom.js';

// Standard page header used by every section page.
export function pageHeader({ kicker, title, text }) {
  return h(
    'section',
    { class: 'page-header' },
    h(
      'div',
      { class: 'container' },
      kicker ? h('p', { class: 'kicker' }, kicker) : null,
      h('h1', { class: 'page-title' }, title),
      text ? h('p', { class: 'page-lead' }, text) : null,
    ),
  );
}

// A titled content band. `action` is an optional { label, href } link.
export function band({ title, kicker, action, className = '' }, ...content) {
  return h(
    'section',
    { class: `band ${className}`.trim() },
    h(
      'div',
      { class: 'container' },
      h(
        'div',
        { class: 'band__head' },
        h('div', {}, kicker ? h('p', { class: 'kicker' }, kicker) : null, h('h2', { class: 'band__title' }, title)),
        action ? h('a', { class: 'link-arrow', href: action.href }, `${action.label} →`) : null,
      ),
      ...content,
    ),
  );
}

// Card used wherever real content will later appear. Always labeled.
export function placeholderCard({ title, text, label = 'Placeholder' }) {
  return h(
    'article',
    { class: 'card ph-card' },
    h('span', { class: 'tag tag--ph' }, label),
    h('h3', { class: 'card__title' }, title),
    h('p', { class: 'card__text' }, text),
    h('div', { class: 'ph-card__lines', 'aria-hidden': 'true' }, h('span'), h('span')),
  );
}
