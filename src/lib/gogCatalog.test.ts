import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchGogCatalog, parseGogPrice } from './gogCatalog';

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
      { id: calls, title: `Game ${calls}`, storeLink: 'https://www.gog.com/en/game/test', price: { final: '1,99 €' } },
    ] });
  };
  try {
    const progress: number[] = [];
    const result = await fetchGogCatalog(new AbortController().signal, p => progress.push(p.page));
    assert.equal(result.length, 2);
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
