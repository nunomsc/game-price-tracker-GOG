import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchGogCatalog, parseGogPrice, gogMetadata } from './gogCatalog';

test('normalizes GOG metadata, image templates and dates for storage and backups', () => {
  const metadata = gogMetadata({
    genres: [{ name: 'Strategy' }, { name: 'Strategy' }], developers: ['Studio'], publishers: ['Publisher'],
    releaseDate: '1999.06.01', operatingSystems: ['windows'], features: [{ name: 'Cloud saves' }],
    screenshots: ['https://images.gog-statics.com/example_{formatter}.jpg', 'javascript:bad'],
    coverHorizontal: 'https://images.gog-statics.com/cover.jpg', coverVertical: null,
  });
  assert.deepEqual(metadata.genres, ['Strategy']);
  assert.deepEqual(metadata.developers, ['Studio']);
  assert.deepEqual(metadata.features, ['Cloud saves']);
  assert.equal(metadata.releaseDate, '1999-06-01');
  assert.deepEqual(metadata.screenshots, ['https://images.gog-statics.com/example_product_card_v2_mobile_slider_639.jpg']);
  assert.deepEqual(JSON.parse(JSON.stringify(metadata)), metadata);
  assert.equal(gogMetadata({ releaseDate: '2026.02.30' }).releaseDate, null);
  assert.deepEqual(gogMetadata({}).genres, []);
});

test('Portuguese prices distinguish free from unavailable', () => {
  assert.equal(parseGogPrice('4,55\u00a0€'), 4.55);
  assert.equal(parseGogPrice('0,00 €'), 0);
  assert.equal(parseGogPrice(null), null);
  assert.throws(() => parseGogPrice('invalid'));
});

test('collects all pages, deduplicates IDs, and rejects incomplete collection', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return Response.json({ pages: 2, productCount: 2, products: [
      { id: calls, title: `Game ${calls}`, storeLink: 'https://www.gog.com/en/game/test', price: { final: '1,99 €' }, genres: [{ name: 'Adventure' }] },
    ] });
  };
  try {
    const progress: number[] = [];
    const result = await fetchGogCatalog(new AbortController().signal, p => progress.push(p.page));
    assert.equal(result.length, 2);
    assert.deepEqual(result[0].gog?.genres, ['Adventure']);
    assert.deepEqual(progress, [1, 2]);
    calls = 0;
    globalThis.fetch = async () => ++calls === 1
      ? Response.json({ pages: 2, productCount: 2, products: [{ id: 1, title: 'Game', storeLink: 'https://www.gog.com', price: null }] })
      : new Response('', { status: 503 });
    await assert.rejects(fetchGogCatalog(new AbortController().signal, () => {}), /503/);
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(fetchGogCatalog(controller.signal, () => {}), { name: 'AbortError' });
  } finally { globalThis.fetch = originalFetch; }
});
