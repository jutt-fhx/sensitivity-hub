import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';

let container = null;

function getContainer() {
  if (!container) {
    container = h('div', { class: 'toast-stack', role: 'region', 'aria-label': 'Notifications', 'aria-live': 'polite' });
    document.body.append(container);
  }
  return container;
}

// type: 'info' | 'success' | 'error'
export function showToast(message, { type = 'info', duration = 3600 } = {}) {
  const toast = h(
    'div',
    { class: `toast toast--${type}`, role: type === 'error' ? 'alert' : 'status' },
    type === 'success' ? icon('check', 18) : null,
    h('span', { class: 'toast__text' }, message),
    h('button', { class: 'toast__close', type: 'button', 'aria-label': 'Dismiss notification', onClick: () => dismiss() }, icon('x', 16)),
  );

  let timer = null;
  function dismiss() {
    clearTimeout(timer);
    toast.classList.add('is-leaving');
    setTimeout(() => toast.remove(), 220);
  }

  getContainer().append(toast);
  timer = setTimeout(dismiss, duration);
  return dismiss;
}
