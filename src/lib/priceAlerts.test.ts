import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPriceAlerts, evaluatePriceAlerts, parseTargetPrice, readPriceAlerts, setPriceAlert } from './priceAlerts';

test('accepts euro amounts including zero, rejects invalid and ambiguous amounts', () => {
  assert.equal(parseTargetPrice(' 9,99 '), 9.99);
  assert.equal(parseTargetPrice('10.00'), 10);
  assert.equal(parseTargetPrice('0'), 0);
  for (const value of ['', '-1', 'NaN', 'Infinity', '1e2', '1.234', '1,234.50', 'free']) assert.equal(parseTargetPrice(value), null);
});

test('alerts once per crossing, including equality, and rearms only above target', () => {
  const initial = [{ userId: 'alice', gameId: 'game', target: 10, reached: false }];
  const check = (alerts: typeof initial, price: number) => evaluatePriceAlerts(alerts, 'alice', new Map([['game', price]]), new Set(['game']));
  const first = check(initial, 10);
  assert.equal(first.triggered.length, 1);
  assert.equal(check(first.alerts, 9).triggered.length, 0);
  const rise = check(first.alerts, 11);
  assert.equal(rise.alerts[0].reached, false);
  assert.equal(check(rise.alerts, 8).triggered.length, 1);
});

test('ignores other accounts, owned/removed games and unavailable prices', () => {
  const alerts = [{ userId: 'alice', gameId: 'game', target: 0, reached: false }];
  for (const price of [undefined, NaN, -1]) {
    const prices = price === undefined ? new Map<string, number>() : new Map([['game', price]]);
    assert.equal(evaluatePriceAlerts(alerts, 'alice', prices, new Set(['game'])).triggered.length, 0);
  }
  assert.equal(evaluatePriceAlerts(alerts, 'bob', new Map([['game', 0]]), new Set(['game'])).triggered.length, 0);
  assert.equal(evaluatePriceAlerts(alerts, 'alice', new Map([['game', 0]]), new Set()).triggered.length, 0);
  assert.equal(evaluatePriceAlerts(alerts, 'alice', new Map([['game', 0]]), new Set(['game'])).triggered.length, 1);
});

test('saved targets and notifications survive repeated checks, edits and account changes', () => {
  const data = new Map<string, string>();
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  } });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: new EventTarget() });
  try {
    const games = [{ id: 'game', name: 'Example', price: '9,99 €' }];
    const check = () => checkPriceAlerts('alice', games, new Set(['game']), 'pt');
    setPriceAlert('alice', 'game', 10);
    setPriceAlert('bob', 'game', 20);
    check(); check();
    assert.equal(JSON.parse(data.get('gptracker_notifications')!).length, 1);
    assert.equal(readPriceAlerts().find(item => item.userId === 'bob')?.reached, false);
    setPriceAlert('alice', 'game', 10);
    check();
    assert.equal(JSON.parse(data.get('gptracker_notifications')!).length, 1);
    setPriceAlert('alice', 'game', 5);
    check();
    games[0].price = '0,00 €';
    check();
    assert.equal(JSON.parse(data.get('gptracker_notifications')!).length, 2);
    setPriceAlert('alice', 'game', null);
    assert.deepEqual(readPriceAlerts().map(item => item.userId), ['bob']);
  } finally {
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
    else Reflect.deleteProperty(globalThis, 'localStorage');
    if (windowDescriptor) Object.defineProperty(globalThis, 'window', windowDescriptor);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
