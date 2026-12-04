import type { IncomingMessage, ServerResponse } from 'node:http';

// Fixed upstream and parameters: this endpoint cannot proxy arbitrary URLs.
export async function gogCatalog(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET') {
    res.writeHead(405, { Allow: 'GET' }).end();
    return;
  }
  const page = new URL(req.url!, 'http://localhost').searchParams.get('page') || '1';
  if (!/^\d+$/.test(page) || Number(page) < 1 || Number(page) > 10000) {
    res.writeHead(400).end('Invalid page');
    return;
  }
  const params = new URLSearchParams({ limit: '48', order: 'asc:title', productType: 'in:game', countryCode: 'PT', locale: 'en-US', currencyCode: 'EUR', hideDlcs: 'true', page });
  try {
    const upstream = await fetch(`https://catalog.gog.com/v1/catalog?${params}`, { signal: AbortSignal.timeout(30000) });
    if (!upstream.ok) {
      res.writeHead(upstream.status, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: `GOG HTTP ${upstream.status}` }));
      return;
    }
    const data = await upstream.json();
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(data));
  } catch {
    res.writeHead(502, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'GOG unavailable' }));
  }
}
