import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSteamGame, steamAppId, searchSteam, steamMetadata } from './steamCatalog';
import { withCurrentPrices } from './currentPrice';
import { evaluatePriceAlerts } from './priceAlerts';

const response = (extra: object = {}) => ({ '620': { success: true, data: {
  steam_appid: 620, type: 'game', name: 'Portal 2', is_free: false,
  price_overview: { currency: 'EUR', final: 975 }, ...extra,
} } });

test('Steam metadata preserves localized dates, cleans descriptions and validates image links', () => {
  const metadata = steamMetadata({
    genres: [{ description: 'Ação' }, { description: 'Ação' }, null],
    developers: [' Valve ', 'Valve'], publishers: ['Valve'],
    release_date: { date: '18 abr. 2011' },
    short_description: 'Uma &quot;aventura&quot; <b>co-op</b> &#38; puzzles.',
    platforms: { windows: true, mac: false, linux: true },
    categories: [{ description: 'Steam Cloud' }, { description: 'Steam Cloud' }],
    header_image: 'https://example.com/header.jpg',
    screenshots: [{ path_full: 'https://example.com/screen.jpg' }, { path_full: 'https://example.com/screen.jpg' }, { path_full: 'javascript:alert(1)' }, null],
  });
  assert.deepEqual(metadata.genres, ['Ação']);
  assert.deepEqual(metadata.developers, ['Valve']);
  assert.deepEqual(metadata.operatingSystems, ['windows', 'linux']);
  assert.deepEqual(metadata.features, ['Steam Cloud']);
  assert.equal(metadata.releaseDateText, '18 abr. 2011');
  assert.equal(metadata.releaseDate, null);
  assert.equal(metadata.description, 'Uma "aventura" co-op & puzzles.');
  assert.deepEqual(metadata.screenshots, ['https://example.com/screen.jpg']);
  assert.equal(metadata.coverVertical, null);
  const game = normalizeSteamGame('620', response({ developers: ['Valve'] }));
  assert.deepEqual(JSON.parse(JSON.stringify(game)).steam.metadata.developers, ['Valve']);
  assert.equal(steamMetadata({ release_date: { date: 'Em breve' } }).releaseDateText, 'Em breve');
  assert.deepEqual(steamMetadata({}).screenshots, []);
  assert.equal(steamMetadata({ header_image: 'http://example.com/image.jpg' }).coverHorizontal, null);
});

test('Steam IDs and links are parsed without accepting arbitrary hosts', () => {
  assert.equal(steamAppId('620'), '620');
  assert.equal(steamAppId('https://store.steampowered.com/app/620/Portal_2/?cc=PT'), '620');
  for (const value of ['Portal', '-620', '0', 'https://example.com/app/620/', 'https://store.steampowered.com.evil.test/app/620/']) assert.equal(steamAppId(value), null);
});

test('Steam prices use EUR cents, distinguish unavailable, free and upcoming games', () => {
  assert.equal(normalizeSteamGame('620', response()).price, '9,75 €');
  assert.equal(normalizeSteamGame('620', response({ is_free: true, price_overview: undefined })).price, '0,00 €');
  for (const extra of [{ price_overview: undefined }, { price_overview: { currency: 'USD', final: 999 } }, { release_date: { coming_soon: true }, is_free: true }]) {
    assert.equal(normalizeSteamGame('620', response(extra)).price, null);
  }
  assert.throws(() => normalizeSteamGame('620', { '620': { success: false } }));
  assert.throws(() => normalizeSteamGame('620', response({ type: 'dlc' })));
  assert.throws(() => normalizeSteamGame('621', response()));
});

test('Steam IDs isolate history and alerts from GOG, unavailable prices stay unavailable', () => {
  const game = normalizeSteamGame('620', response());
  const current = withCurrentPrices([game], { '620': [{ date: '2026-01-01', price: 1 }], 'steam:620': [{ date: '2026-01-01', price: 9.75 }] });
  assert.equal(current[0].price, '9,75 €');
  const missing = normalizeSteamGame('620', response({ price_overview: undefined }));
  assert.equal(withCurrentPrices([missing], { 'steam:620': [{ date: '2026-01-01', price: 9.75 }] })[0].price, null);
  const result = evaluatePriceAlerts([{ userId: 'alice', gameId: 'steam:620', target: 10, reached: false }], 'alice', new Map([['620', 1]]), new Set(['steam:620']));
  assert.equal(result.triggered.length, 0);
});

test('Steam search filters bundles and propagates upstream errors', async () => {
  const previous = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ items: [
      { type: 'app', id: 620, name: 'Portal 2' }, { type: 'bundle', id: 1, name: 'Bundle' },
    ] }));
    assert.deepEqual(await searchSteam('Portal', new AbortController().signal), [{ id: '620', name: 'Portal 2' }]);
    globalThis.fetch = async () => new Response('', { status: 429 });
    await assert.rejects(searchSteam('Portal', new AbortController().signal), /429/);
  } finally { globalThis.fetch = previous; }
});
