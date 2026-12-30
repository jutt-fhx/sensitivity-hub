import { h, href } from '../utils/dom.js';
import { getDb } from '../firebase/app.js';
import { PROFILE_FIELDS, loadProfile } from '../services/publicProfile.js';

// Public, opt-in profiles only. Fills `body` with one profile or the directory.
export async function loadPublicProfiles(body, id) {
  const db = await getDb();
  const fs = await import('firebase/firestore');
  if (id) {
    const p = await loadProfile(db, fs, id);
    return body.replaceChildren(
      p ? h('article', { class: 'card stack' },
        h('h2', { class: 'card__title' }, p.nickname),
        PROFILE_FIELDS.slice(1).map(([k, label]) => (p[k] ? h('p', { class: 'card__text' }, `${label}: ${p[k]}`) : null)))
        : h('p', { class: 'notice' }, 'This player has no public profile.'),
      h('a', { href: href('/player-profiles') }, 'All players'));
  }
  const docs = (await fs.getDocs(fs.query(fs.collection(db, 'publicProfiles'), fs.limit(60)))).docs;
  return body.replaceChildren(h('h2', {}, 'Players'), docs.length
    ? h('div', { class: 'grid grid--3' }, docs.map((d) => h('article', { class: 'card' },
      h('h3', { class: 'card__title' }, h('a', { href: href(`/player-profiles?id=${d.id}`) }, d.data().nickname)))))
    : h('p', {}, 'No public profiles yet.'));
}
