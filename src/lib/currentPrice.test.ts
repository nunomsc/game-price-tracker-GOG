import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withCurrentPrices } from './currentPrice';

test('cards use the newest dated price, even when an older cheaper record is imported last', () => {
  const games = [{ id: '1', name: 'Game', link: '', price: '2,00 €' }];
  assert.equal(withCurrentPrices(games, { '1': [
    { date: '2026-12-03', price: 19.99 },
    { date: '2026-11-01', price: 2 },
  ] })[0].price, '19,99 €');
  assert.equal(games[0].price, '2,00 €');
});

test('current price can be zero and missing history has no price', () => {
  const games = [{ id: '1', name: 'Game', link: '', price: '2,00 €' }];
  assert.equal(withCurrentPrices(games, { '1': [
    { date: '2026-12-01', price: 2 }, { date: '2026-12-03', price: 0 },
  ] })[0].price, '0,00 €');
  assert.equal(withCurrentPrices(games, {})[0].price, null);
});
