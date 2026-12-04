import type { Game } from '../data/gamesData';

export interface CatalogProgress { page: number; pages: number; collected: number; total: number }

export function parseGogPrice(value: unknown): number | null {
  if (value == null) return null;
  const price = typeof value === 'number' ? value : Number(String(value).replace(/[\s€]/g, '').replace(',', '.'));
  if (!Number.isFinite(price) || price < 0 || value === '') throw new Error('Invalid GOG price');
  return price;
}

export async function fetchGogCatalog(signal: AbortSignal, onProgress: (progress: CatalogProgress) => void): Promise<Game[]> {
  const games = new Map<string, Game>();
  let pages = 1;
  for (let page = 1; page <= pages; page++) {
    signal.throwIfAborted();
    const response = await fetch(`/api/gog/catalog?page=${page}`, { signal });
    if (!response.ok) throw new Error(`GOG HTTP ${response.status} (${page})`);
    const data = await response.json();
    if (!Number.isInteger(data.pages) || data.pages < 1 || data.pages > 10000 || !Array.isArray(data.products) || !data.products.length) {
      throw new Error('Invalid GOG catalog response');
    }
    pages = data.pages;
    for (const product of data.products) {
      if (!product.id || typeof product.title !== 'string' || typeof product.storeLink !== 'string') throw new Error('Invalid GOG product');
      const price = parseGogPrice(product.price?.final);
      games.set(String(product.id), {
        id: String(product.id), name: product.title, link: product.storeLink,
        price: price === null ? null : `${price.toFixed(2).replace('.', ',')} €`,
        image: product.coverHorizontal || null,
      });
    }
    onProgress({ page, pages, collected: games.size, total: data.productCount });
    if (page < pages) await new Promise(resolve => setTimeout(resolve, 300));
  }
  signal.throwIfAborted();
  return [...games.values()];
}
