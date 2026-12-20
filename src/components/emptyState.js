import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';

// actions: [{ label, href?, onClick?, variant? }]
export function emptyState({ iconName = 'inbox', title, text, actions = [] }) {
  return h(
    'div',
    { class: 'empty-state' },
    h('div', { class: 'empty-state__icon' }, icon(iconName, 34)),
    h('h2', { class: 'empty-state__title' }, title),
    text ? h('p', { class: 'empty-state__text' }, text) : null,
    actions.length
      ? h(
          'div',
          { class: 'empty-state__actions' },
          actions.map((action) =>
            action.href
              ? h('a', { class: `btn btn--${action.variant || 'primary'}`, href: action.href }, action.label)
              : h('button', { class: `btn btn--${action.variant || 'primary'}`, type: 'button', onClick: action.onClick }, action.label),
          ),
        )
      : null,
  );
}
