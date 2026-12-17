import { test } from 'node:test';
import assert from 'node:assert/strict';
import { steamStore } from './steam';

async function request(url: string, method = 'GET') {
  let status = 0;
  let body = '';
  const res = {
    setHeader() {},
    writeHead(code: number) { status = code; return this; },
    end(value = '') { body = value; },
  };
  await steamStore({ url, method } as any, res as any);
  return { status, body };
}

test('Steam proxy validates parameters and uses a fixed regional upstream', async () => {
  const previous = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async (input) => {
      calls++;
      const url = new URL(String(input));
      assert.equal(url.origin, 'https://store.steampowered.com');
      assert.equal(url.searchParams.get('cc'), 'PT');
      assert.equal(url.searchParams.get('l'), 'portuguese');
      return new Response(JSON.stringify({ items: [] }));
    };
    assert.equal((await request('/?q=x')).status, 400);
    assert.equal((await request('/?appId=https://example.com')).status, 400);
    assert.equal((await request('/?q=portal', 'POST')).status, 405);
    assert.equal(calls, 0);
    assert.equal((await request('/?q=portal')).status, 200);
    assert.equal((await request('/?q=portal')).status, 200);
    assert.equal(calls, 1);
    globalThis.fetch = async () => new Response('', { status: 429 });
    assert.equal((await request('/?appId=620')).status, 429);
    globalThis.fetch = async () => { throw new Error('timeout'); };
    assert.equal((await request('/?appId=620')).status, 502);
  } finally { globalThis.fetch = previous; }
});
