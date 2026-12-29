import { h } from '../utils/dom.js';
import { showToast } from './toast.js';
import { getDb } from '../firebase/app.js';
import { PROFILE_FIELDS, loadProfile, saveProfile } from '../services/publicProfile.js';

export function profileForm(uid) {
  const inputs = Object.fromEntries(PROFILE_FIELDS.map(([key, , max]) =>
    [key, h(key === 'introduction' ? 'textarea' : 'input', { class: 'input', name: key, maxlength: max, disabled: true })]));
  const button = h('button', { class: 'btn btn--primary btn--sm', type: 'submit', disabled: true }, 'Save profile');
  const connect = async () => [await getDb(), await import('firebase/firestore')];

  // Fields and button stay disabled until loading finishes, so late data cannot
  // overwrite typing, and a failed load can never be saved over.
  connect().then(async ([db, fs]) => {
    const profile = await loadProfile(db, fs, uid);
    for (const [key] of PROFILE_FIELDS) {
      inputs[key].value = profile?.[key] ?? '';
      inputs[key].disabled = false;
    }
    button.disabled = false;
  }).catch(() => showToast('Could not load your profile.', { type: 'error' }));

  return h('form', {
    class: 'card', style: 'margin-bottom:22px;display:grid;gap:12px',
    onSubmit: async (event) => {
      event.preventDefault();
      button.disabled = true;
      try {
        const [db, fs] = await connect();
        await saveProfile(db, fs, uid, Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.value])));
        showToast('Profile saved.', { type: 'success' });
      } catch (error) {
        console.error(error.code, error.message);
        showToast(error.code ? 'Could not save your profile.' : error.message, { type: 'error' });
      } finally {
        button.disabled = false;
      }
    },
  },
  h('h2', { class: 'card__title' }, 'Public profile'),
  h('p', { class: 'card__text' }, 'Everyone can see what you enter here.'),
  PROFILE_FIELDS.map(([key, label]) => h('label', {}, label, inputs[key])),
  button);
}
