import type { IncomingMessage, ServerResponse } from 'node:http';

const cache = new Map<string, { expires: number; data: unknown }>();

export async function steamStore(req: IncomingMessage, res: ServerResponse) {
  const send = (status: number, data: unknown) => res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(data));
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); send(405, { error: 'Method not allowed' }); return; }
  const params = new URL(req.url!, 'http://localhost').searchParams;
  const appId = params.get('appId');
  const query = params.get('q')?.trim();
  if (appId ? !/^[1-9]\d{0,9}$/.test(appId) : !query || query.length < 2 || query.length > 100) {
    send(400, { error: 'Invalid Steam query' }); return;
  }
  const upstreamParams = new URLSearchParams({ cc: 'PT', l: 'portuguese', ...(appId ? { appids: appId } : { term: query! }) });
  const url = `https://store.steampowered.com/api/${appId ? 'appdetails' : 'storesearch'}/?${upstreamParams}`;
  const saved = cache.get(url);
  if (saved && saved.expires > Date.now()) { send(200, saved.data); return; }
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) { send(response.status === 429 ? 429 : 502, { error: 'Steam unavailable. Try again later.' }); return; }
    const data = await response.json();
    if (cache.size >= 300) cache.delete(cache.keys().next().value!);
    cache.set(url, { expires: Date.now() + 60000, data });
    send(200, data);
  } catch { send(502, { error: 'Steam unavailable. Try again later.' }); }
}
