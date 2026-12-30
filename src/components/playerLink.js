import { h, href } from '../utils/dom.js';
import { playerName } from '../services/publicProfile.js';

// A link only for players who opted into a public profile.
export async function playerLink(db, fs, uid) {
  const name = await playerName(db, fs, uid);
  return name === 'Player' ? h('span', {}, name) : h('a', { href: href(`/player-profiles?id=${uid}`) }, name);
}
