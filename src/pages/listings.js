import { h, href } from '../utils/dom.js';
import { pageHeader } from '../components/layout.js';
import { showToast } from '../components/toast.js';
import { openAuthModal } from '../components/authModal.js';
import { getDb, EMULATORS } from '../firebase/app.js';
import { getAuthState } from '../services/auth.js';
import * as m from '../services/membership.js';

const FIELDS = {
  teams: [['name', 'Name', 60], ['requirements', 'Requirements', 500], ['playstyle', 'Playstyle', 100]],
  guilds: [['name', 'Name', 60], ['description', 'Description', 1000], ['rules', 'Rules', 2000]],
};
// Off on the live site until the owner publishes rules.
export const LISTINGS_ENABLED = EMULATORS;

export function renderListings(item, coll, query) {
  const body = h('div', { class: 'container page-body', style: 'display:grid;gap:16px' });
  const apps = coll === 'teams' ? 'teamApplications' : 'guildApplications';
  const id = query.get('id');
  const uid = getAuthState().user?.uid;
  let db; let fs;

  const btn = (label, action) => h('button', {
    class: 'btn btn--primary btn--sm', type: 'button',
    onClick: async (e) => {
      e.target.disabled = true;
      try { await action(); await load(); } catch (error) {
        console.error(error);
        showToast('That action was not allowed. Refresh and try again.', { type: 'error' });
        e.target.disabled = false;
      }
    },
  }, label);
  const card = (...kids) => h('article', { class: 'card', style: 'display:grid;gap:8px' }, ...kids);
  const all = async (...q) => (await fs.getDocs(fs.query(fs.collection(db, q[0]), ...q.slice(1)))).docs.map((d) => ({ id: d.id, ...d.data() }));
  // A name links to a profile only when that player opted into a public one.
  const player = async (who) => {
    const nick = (await fs.getDoc(fs.doc(db, 'publicProfiles', who))).data()?.nickname;
    return nick ? h('a', { href: href(`/player-profiles?id=${who}`) }, nick) : h('span', {}, `Player ${who.slice(0, 6)}`);
  };
  const history = (list) => (list.length ? [h('h3', {}, 'Your application history'),
    ...list.map((a) => card(h('p', {}, `${a.submittedAt.toDate().toLocaleString()} — ${a.status}`)))] : []);

  const subDocs = async (...path) => (await fs.getDocs(fs.collection(db, ...path))).docs;

  function form(old) {
    const inputs = FIELDS[coll].map(([key, label, max]) => {
      const el = h(max > 100 ? 'textarea' : 'input', { class: 'input', name: key, maxlength: max, required: key === 'name' });
      el.value = old?.[key] ?? '';
      return [key, label, el];
    });
    return h('form', {
      class: 'card', style: 'display:grid;gap:8px',
      onSubmit: async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(inputs.map(([k, , el]) => [k, el.value.trim()]));
        try {
          if (old) {
            if (!await m.editListing(db, fs, coll, id, data)) return showToast('Nothing changed.');
          } else window.location.hash = `/${item.id}?id=${await m.createListing(db, fs, coll, uid, data)}`;
          showToast('Saved. It is public after moderator approval.', { type: 'success' });
          if (old) await load();
        } catch (error) { console.error(error); showToast('Could not save.', { type: 'error' }); }
      },
    },
    h('h2', { class: 'card__title' }, old ? 'Edit listing' : 'Create a listing'),
    inputs.map(([, label, el]) => h('label', {}, label, el)),
    h('button', { class: 'btn btn--primary btn--sm', type: 'submit' }, old ? 'Save changes' : 'Create'));
  }

  const summary = (l) => card(
    h('h2', { class: 'card__title' }, h('a', { href: href(`/${item.id}?id=${l.id}`) }, l.name)),
    h('p', { class: 'card__text' }, `${l.status}${l.recruitmentOpen ? '' : ' · not recruiting'}`));

  async function detail() {
    let l;
    try { l = (await fs.getDoc(fs.doc(db, coll, id))).data(); } catch (error) { console.warn(error.code); }
    const mineAll = async () => (await m.myApplications(db, fs, coll, uid)).filter((a) => a.targetId === id)
      .sort((a, b) => b.submittedAt.toMillis() - a.submittedAt.toMillis());
    if (!l) {
      // Unpublished or closed: an applicant still sees, and can cancel, their own records.
      const mine = uid ? await mineAll() : [];
      const pending = mine.find((a) => a.status === 'pending');
      return [h('p', { class: 'notice' }, 'This listing is not available.'),
        ...(pending ? [btn('Cancel application', () => m.cancelApplication(db, fs, coll, pending.id))] : []),
        ...history(mine)];
    }
    const lead = uid && l.leaderUid === uid;
    const out = [card(h('h2', { class: 'card__title' }, l.name), h('p', { class: 'card__text' }, `Status: ${l.status}`),
      FIELDS[coll].slice(1).map(([k, label]) => (l[k] ? h('p', { class: 'card__text' }, `${label}: ${l[k]}`) : null)))];
    out.push(h('p', { class: 'card__text' }, 'Leader: ', await player(l.leaderUid)));
    if (!uid) return [...out, btn('Sign in to apply', async () => openAuthModal('login'))];
    // The rules let only the leader, moderators and current members list the roster.
    try {
      const members = await subDocs(coll, id, 'members');
      out.push(h('h3', {}, 'Members'), ...(members.length
        ? [card(...await Promise.all(members.map(async (d) => h('p', { class: 'card__text' }, await player(d.id)))))]
        : [h('p', {}, 'No members yet.')]));
    } catch (error) { if (error.code !== 'permission-denied') throw error; }
    if (lead) {
      const list = await all(apps, fs.where('targetId', '==', id));
      const rows = await Promise.all(list.map(async (a) => card(
        h('p', { class: 'card__text' }, await player(a.applicantUid), `: ${a.status}`),
        a.status === 'pending' ? [l.status === 'closed' ? null : btn('Accept', () => m.decide(db, fs, coll, a.id, uid, 'accepted')), btn('Reject', () => m.decide(db, fs, coll, a.id, uid, 'rejected'))] : null,
        a.status === 'accepted' ? btn('Remove member', () => m.endMembership(db, fs, coll, a.id, uid)) : null)));
      out.push(h('h3', {}, 'Applications and members'), ...(rows.length ? rows : [h('p', {}, 'No applications yet.')]));
      if (l.status !== 'closed') out.push(form(l), btn('Close listing', async () => {
        const failed = await m.closeListing(db, fs, coll, id);
        if (failed) showToast(`Closed, but ${failed} player(s) could not be notified.`, { type: 'error' });
      }));
      return out;
    }
    const mine = await mineAll();
    const current = mine.find((a) => ['pending', 'accepted'].includes(a.status));
    if (current?.status === 'accepted') out.push(btn('Leave', () => m.endMembership(db, fs, coll, current.id, uid)));
    else if (current) out.push(btn('Cancel application', () => m.cancelApplication(db, fs, coll, current.id)));
    else if (l.status === 'published' && l.recruitmentOpen) out.push(btn('Apply to join', () => m.apply(db, fs, coll, id, uid)));
    out.push(...history(mine));
    return out;
  }

  async function load() {
    try {
      db = await getDb(); fs = await import('firebase/firestore');
      if (id) { body.replaceChildren(...await detail()); return; }
      const published = await all(coll, fs.where('status', '==', 'published'));
      const own = uid ? await all(coll, fs.where('leaderUid', '==', uid)) : [];
      body.replaceChildren(...[
        uid ? form() : btn('Sign in to create a listing', async () => openAuthModal('login')),
        own.length ? h('h3', {}, 'Your listings') : null, ...own.map(summary),
        h('h3', {}, 'Open listings'), ...(published.length ? published.map(summary) : [h('p', {}, 'Nothing published yet.')]),
      ].filter(Boolean));
    } catch (error) {
      console.error(error);
      body.replaceChildren(h('p', { class: 'notice' }, 'This page could not be loaded.'));
    }
  }
  load();
  return h('div', { class: 'page-enter' }, pageHeader({ kicker: 'Community', title: item.label, text: item.blurb }), body);
}
