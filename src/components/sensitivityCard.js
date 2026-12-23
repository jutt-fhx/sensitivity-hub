import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { copyText } from '../utils/clipboard.js';
import { formatDate, valueOrDash } from '../utils/format.js';
import { showToast } from './toast.js';
import { openAuthModal } from './authModal.js';
import { getAuthState } from '../services/auth.js';
import { FAVORITES_SYNC_ENABLED, addFavorite, canPersist, isFavorite, removeFavorite } from '../services/favorites.js';

// Ready-made sensitivity CARD (a library entry), not a generator.
// Shape: { id, placeholder?, brand, model, image, ram, androidVersion, dpi,
//          sensitivity: { general, redDot, scope2x, scope4x, sniper, freeLook },
//          updatedAt, verified }
const FIELDS = [
  ['general', 'General'],
  ['redDot', 'Red Dot'],
  ['scope2x', '2x Scope'],
  ['scope4x', '4x Scope'],
  ['sniper', 'Sniper Scope'],
  ['freeLook', 'Free Look'],
];

const hasValue = (v) => v !== null && v !== undefined && v !== '';

function copyButton(label, value) {
  const disabled = !hasValue(value);
  return h(
    'button',
    {
      class: 'icon-btn',
      type: 'button',
      disabled,
      title: disabled ? 'No value yet' : `Copy ${label}`,
      'aria-label': `Copy ${label}`,
      onClick: async () => {
        const ok = await copyText(String(value));
        showToast(ok ? `${label} copied` : 'Could not copy. Copy it manually.', { type: ok ? 'success' : 'error', duration: 2000 });
      },
    },
    icon('copy', 16),
  );
}

export function sensitivityCard(card) {
  const values = card.sensitivity || {};
  const allText = FIELDS.filter(([key]) => hasValue(values[key]))
    .map(([key, label]) => `${label}: ${values[key]}`)
    .join('\n');

  const favButton = h('button', {
    class: 'icon-btn icon-btn--fav',
    type: 'button',
    'aria-pressed': FAVORITES_SYNC_ENABLED && !card.placeholder && isFavorite(card.id) ? 'true' : 'false',
    'aria-label': `Favorite ${card.brand} ${card.model}`,
    // Lets the favorites service refresh this button when favorites load.
    'data-fav-id': FAVORITES_SYNC_ENABLED && !card.placeholder ? card.id : null,
    title: 'Favorite',
    onClick: async () => {
      const { status, user } = getAuthState();
      if (status !== 'signed-in') {
        showToast('Sign in to save favorites.', { type: 'info' });
        openAuthModal('login');
        return;
      }
      const pressed = favButton.getAttribute('aria-pressed') !== 'true';

      // Placeholder cards, or sync switched off: session-only, as before.
      if (!canPersist(card)) {
        favButton.setAttribute('aria-pressed', String(pressed));
        showToast(pressed ? 'Marked as favorite (this session only for now).' : 'Removed from favorites.', { duration: 2400 });
        return;
      }

      // Saved to the user's own Firestore subcollection.
      favButton.setAttribute('aria-pressed', String(pressed));
      favButton.disabled = true;
      try {
        if (pressed) await addFavorite(user.uid, card.id);
        else await removeFavorite(user.uid, card.id);
        showToast(pressed ? 'Saved to your favorites.' : 'Removed from favorites.', { type: 'success', duration: 2000 });
      } catch (error) {
        console.error(error);
        favButton.setAttribute('aria-pressed', String(!pressed));
        showToast('Could not update your favorites. Please try again.', { type: 'error' });
      } finally {
        favButton.disabled = false;
      }
    },
  }, icon('heart', 18));

  return h(
    'article',
    { class: 'card sens-card' },
    h(
      'div',
      { class: 'sens-card__media' },
      card.image ? h('img', { src: card.image, alt: `${card.brand} ${card.model}`, loading: 'lazy' }) : icon('phone', 44),
      card.placeholder ? h('span', { class: 'tag tag--ph sens-card__ph' }, 'Placeholder') : null,
      card.verified ? h('span', { class: 'badge-verified' }, icon('verified', 14), 'Verified') : null,
      favButton,
    ),
    h(
      'div',
      { class: 'sens-card__body' },
      h('p', { class: 'sens-card__brand' }, card.brand),
      h('h3', { class: 'sens-card__model' }, card.model),
      h(
        'dl',
        { class: 'spec-list' },
        h('div', {}, h('dt', {}, 'RAM'), h('dd', {}, valueOrDash(card.ram))),
        h('div', {}, h('dt', {}, 'Android'), h('dd', {}, valueOrDash(card.androidVersion))),
        h('div', {}, h('dt', {}, 'DPI (optional)'), h('dd', {}, valueOrDash(card.dpi))),
        h('div', {}, h('dt', {}, 'Updated'), h('dd', {}, formatDate(card.updatedAt))),
      ),
      h(
        'ul',
        { class: 'sens-list' },
        FIELDS.map(([key, label]) =>
          h(
            'li',
            { class: 'sens-row' },
            h('span', { class: 'sens-row__label' }, label),
            h('strong', { class: 'sens-row__value' }, valueOrDash(values[key])),
            copyButton(label, values[key]),
          ),
        ),
      ),
      h(
        'div',
        { class: 'sens-card__actions' },
        h(
          'button',
          {
            class: 'btn btn--primary btn--sm',
            type: 'button',
            disabled: !allText,
            title: allText ? 'Copy all values' : 'No values yet',
            onClick: async () => {
              const ok = await copyText(allText);
              showToast(ok ? 'All values copied' : 'Could not copy. Copy them manually.', { type: ok ? 'success' : 'error', duration: 2000 });
            },
          },
          icon('copy', 16),
          'Copy All',
        ),
        h(
          'button',
          {
            class: 'btn btn--ghost btn--sm',
            type: 'button',
            onClick: () => showToast('The details view arrives in a later phase.', { duration: 2600 }),
          },
          'View Details',
        ),
      ),
    ),
  );
}
