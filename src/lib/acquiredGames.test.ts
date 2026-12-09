import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readAcquiredGames, setGameAcquired } from './acquiredGames';

test('owned games persist without duplicates and undo affects only the selected account', () => {
  const data = new Map<string, string>();
  const storageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  } });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: new EventTarget() });
  try {
    setGameAcquired('alice', 'game1', true);
    setGameAcquired('alice', 'game1', true);
    setGameAcquired('bob', 'game1', true);
    assert.equal(readAcquiredGames().length, 2);
    assert.ok(readAcquiredGames().every(item => Number.isFinite(Date.parse(item.acquiredAt))));
    setGameAcquired('alice', 'game1', false);
    assert.deepEqual(readAcquiredGames().map(item => item.userId), ['bob']);
  } finally {
    if (storageDescriptor) Object.defineProperty(globalThis, 'localStorage', storageDescriptor);
    else Reflect.deleteProperty(globalThis, 'localStorage');
    if (windowDescriptor) Object.defineProperty(globalThis, 'window', windowDescriptor);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
