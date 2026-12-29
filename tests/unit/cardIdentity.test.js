import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cardKey } from '../../src/data/cardIdentity.js';

const base = { brandId: 'samsung', model: 'Galaxy A15', ram: '8 GB', androidVersion: '14' };
const same = (over) => cardKey({ ...base, ...over }) === cardKey(base);

test('spelling, DPI and sensitivity do not change identity', () => {
  assert.ok(same({ model: '  galaxy   a15 ', ram: '8gb', androidVersion: 'Android 14' }));
  assert.ok(same({ dpi: 600, sensitivity: { general: 1 } }));
});
test('each identity field matters', () => {
  for (const over of [{ brandId: 'poco' }, { model: 'Galaxy A16' }, { ram: '6 GB' }, { androidVersion: '15' }]) assert.ok(!same(over));
});
test('the key is a safe document ID', () => assert.ok(!cardKey({ ...base, model: 'A/B|C' }).includes('/')));
