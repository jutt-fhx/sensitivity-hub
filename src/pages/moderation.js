import { h, href } from '../utils/dom.js';
import { pageHeader } from '../components/layout.js';
import { playerLink } from '../components/playerLink.js';
import { showToast } from '../components/toast.js';
import { getDb } from '../firebase/app.js';
import { getAuthState } from '../services/auth.js';
import { reviewListing } from '../services/membership.js';
import { myModeration } from '../services/staff.js';

const STATES = ['pending', 'published', 'rejected', 'closed'];
const KINDS = { teams: ['Team', '/find-a-team'], guilds: ['Guild', '/guild-hub'] };
const SHOWN = ['requirements', 'description', 'rules', 'playstyle'];

// Moderator queue. Hiding it from others is convenience only: the Firestore
// rules decide who may read unpublished listings and who may decide.
export function renderModeration(query) {
  const body = h('div', { class: 'container page-body stack' });
  const uid = getAuthState().user?.uid;
  const state = STATES.includes(query.get('state')) ? query.get('state') : 'pending';
  const say = (text) => body.replaceChildren(h('p', { class: 'notice' }, text));

  async function load() {
    if (!uid) return say('Sign in with a moderator account.');
    const db = await getDb();
    const fs = await import('firebase/firestore');
    const colls = await myModeration(db, fs, uid);
    if (!colls.length) return say('You do not have permission to moderate listings.');
    const groups = await Promise.all(colls.map(async (coll) => {
      const docs = (await fs.getDocs(fs.query(fs.collection(db, coll), fs.where('status', '==', state)))).docs;
      return docs.map((d) => [coll, { id: d.id, ...d.data() }]);
    }));
    const cards = await Promise.all(groups.flat().map(async ([coll, l]) => {
      const reviews = (await fs.getDocs(fs.collection(db, coll, l.id, 'reviews'))).docs
        .map((d) => d.data()).sort((a, b) => b.reviewedAt.toMillis() - a.reviewedAt.toMillis());
      const [kind, path] = KINDS[coll];
      const leader = await playerLink(db, fs, l.leaderUid);
      const decide = (decision, label) => h('button', {
        class: `btn btn--sm ${decision === 'published' ? 'btn--primary' : 'btn--ghost'}`, type: 'button',
        onClick: async (event) => {
          event.target.disabled = true;
          try {
            await reviewListing(db, fs, coll, l, uid, decision);
            showToast(`${kind} ${decision}.`, { type: 'success' });
          } catch (error) {
            console.error(error);
            showToast('Not saved. The listing changed or was already decided; showing the latest.', { type: 'error' });
          }
          await load();
        },
      }, label);
      return h('article', { class: 'card stack' },
        h('p', { class: 'kicker' }, `${kind} · ${l.status}`),
        h('h2', { class: 'card__title' }, l.name),
        SHOWN.map((k) => (l[k] ? h('p', { class: 'card__text' }, `${k}: ${l[k]}`) : null)),
        h('p', { class: 'card__text' }, 'Leader: ', leader),
        h('a', { href: href(`${path}?id=${l.id}`) }, 'Open listing'),
        l.leaderUid === uid
          ? h('p', { class: 'notice' }, 'This is your listing. Another moderator must decide it.')
          : l.status === 'pending' ? h('div', { class: 'row' }, decide('published', 'Publish'), decide('rejected', 'Reject')) : null,
        reviews.map((r) => h('p', { class: 'card__text' },
          `${r.decision} by ${r.reviewedBy === uid ? 'you' : r.reviewedBy} on ${r.reviewedAt.toDate().toLocaleString()} (as "${r.snapshot.name}")`)));
    }));
    return body.replaceChildren(
      h('nav', { class: 'chip-row', 'aria-label': 'Listing state' }, STATES.map((s) =>
        h('a', { class: 'chip', href: href(`/moderation?state=${s}`), 'aria-current': s === state ? 'true' : null }, s))),
      ...(cards.length ? cards : [h('p', {}, `No ${state} listings.`)]),
    );
  }
  load().catch((error) => { console.error(error); say('The moderation queue could not be loaded.'); });
  return h('div', { class: 'page-enter' }, pageHeader({ kicker: 'Staff', title: 'Moderation', text: 'Review team and guild listings.' }), body);
}
