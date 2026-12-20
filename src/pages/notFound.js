import { h, href } from '../utils/dom.js';

export function renderNotFound() {
  return h(
    'div',
    { class: 'container nf page-enter' },
    h('div', {},
      h('div', { class: 'nf__code' }, '404'),
      h('h1', { class: 'band__title' }, 'Page not found'),
      h('p', { class: 'nf__text' }, "The page you're looking for doesn't exist or has moved."),
      h('a', { class: 'btn btn--primary', href: href('/') }, 'Back to Home'),
    ),
  );
}

export function renderError() {
  return h(
    'div',
    { class: 'container nf' },
    h('div', {},
      h('h1', { class: 'band__title' }, 'Something went wrong'),
      h('p', { class: 'nf__text' }, 'This page failed to load. Please refresh and try again.'),
      h('a', { class: 'btn btn--primary', href: href('/') }, 'Back to Home'),
    ),
  );
}
