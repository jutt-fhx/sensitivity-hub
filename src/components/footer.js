import { h, href } from '../utils/dom.js';
import { logoMark } from '../utils/icons.js';
import { NAV_ITEMS } from '../data/navigation.js';

export function createFooter(host) {
  host.append(
    h('div', { class: 'container footer' },
      h('div', { class: 'footer__brand' },
        h('a', { class: 'brand', href: href('/') }, logoMark(32), h('span', { class: 'brand__text' }, 'FF ', h('em', {}, 'COMMUNITY'), ' HUB')),
        h('p', {}, 'A community-built hub for Free Fire players.'),
      ),
      h('nav', { class: 'footer__links', 'aria-label': 'Sections' },
        NAV_ITEMS.filter((item) => item.id !== 'home').map((item) => h('a', { href: href(item.path) }, item.label)),
      ),
    ),
    h('div', { class: 'container footer__legal' },
      h('p', {}, 'This is an unofficial community project and is not affiliated with, endorsed by, or sponsored by Garena. Free Fire is a trademark of its respective owner.'),
      h('p', {}, `© ${new Date().getFullYear()} Free Fire Community Hub`),
    ),
  );
}
