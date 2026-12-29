import { h, href } from '../utils/dom.js';
import { pageHeader } from '../components/layout.js';
import { showToast } from '../components/toast.js';
import { getDb } from '../firebase/app.js';
import { getAuthState } from '../services/auth.js';

// Every message is a fixed template built here from the stored type and status.
const TEXT = {
  'application.decision': (kind, status) => `Your ${kind} application was ${status}.`,
  'application.received': (kind) => `You received a new ${kind} application.`,
  'membership.ended': (kind, status) => (status === 'left' ? `A member left your ${kind}.` : `You were removed from a ${kind}.`),
  'listing.closed': (kind) => `A ${kind} you joined or applied to was closed.`,
};

export function renderNotifications(item) {
  const body = h('div', { class: 'container page-body stack' });
  const uid = getAuthState().user?.uid;
  async function load() {
    if (!uid) return body.replaceChildren(h('p', {}, 'Sign in to see your notifications.'));
    const db = await getDb();
    const fs = await import('firebase/firestore');
    const docs = (await fs.getDocs(fs.collection(db, 'users', uid, 'notifications'))).docs
      .sort((a, b) => b.data().createdAt.toMillis() - a.data().createdAt.toMillis());
    const rows = await Promise.all(docs.map(async (d) => {
      const n = d.data();
      const team = n.refColl.startsWith('team');
      const kind = team ? 'team' : 'guild';
      // A listing or application that is no longer readable just gets no link.
      let target = null;
      try {
        if (n.type !== 'listing.closed') target = (await fs.getDoc(fs.doc(db, n.refColl, n.refId))).data()?.targetId;
      } catch (error) { console.warn(error.code); }
      return h('article', { class: 'card stack' },
        h('p', { class: 'card__text' }, `${n.read ? '' : '● New: '}${TEXT[n.type]?.(kind, n.status) ?? 'Notification'}`),
        h('p', { class: 'card__text' }, n.createdAt.toDate().toLocaleString()),
        target ? h('a', { href: href(`/${team ? 'find-a-team' : 'guild-hub'}?id=${target}`) }, `View ${kind}`) : null,
        h('button', {
          class: 'btn btn--ghost btn--sm', type: 'button',
          onClick: async () => {
            try { await fs.updateDoc(d.ref, { read: !n.read }); await load(); } catch (error) {
              console.error(error); showToast('Could not update. Try again.', { type: 'error' });
            }
          },
        }, n.read ? 'Mark unread' : 'Mark read'));
    }));
    return body.replaceChildren(...(rows.length ? rows : [h('p', {}, 'You have no notifications.')]));
  }
  load().catch(() => body.replaceChildren(h('p', { class: 'notice' }, 'Notifications could not be loaded.')));
  return h('div', { class: 'page-enter' }, pageHeader({ kicker: 'Account', title: item.label, text: item.blurb }), body);
}
