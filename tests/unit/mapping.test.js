import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isUnavailable, selectCards, toCard, toEntry } from '../../src/data/mapping.js';

const at = (ms) => ({ toDate: () => new Date(ms) });
const cards = [
  toCard('a', { updatedAt: at(1), featured: true, popularRank: 2 }),
  toCard('b', { updatedAt: at(2), popularRank: 1, verified: 'yes' }),
];
const ids = (kind) => selectCards(cards, kind).map((c) => c.id);

test('card selection', () => {
  assert.deepEqual(ids('latest'), ['b', 'a']);
  assert.deepEqual(ids('featured'), ['a']);
  assert.deepEqual(ids('popular'), ['b', 'a']);
});
test('only boolean true is verified', () => assert.equal(cards[1].verified, false));
test('entry titles', () => {
  assert.equal(toEntry('x', { name: 'Team' }).title, 'Team');
  assert.equal(toEntry('x', { title: 5 }).title, 'Untitled');
});
test('only permission-denied counts as unavailable', () => {
  assert.equal(isUnavailable({ code: 'permission-denied' }), true);
  assert.equal(isUnavailable({ code: 'unavailable' }), false);
});
