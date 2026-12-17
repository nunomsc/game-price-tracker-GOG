import type { Game, GameMetadataData } from '../data/gamesData';

const steamImage = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : null; }
  catch { return null; }
};

const steamNames = (value: unknown): string[] => Array.isArray(value)
  ? [...new Set(value.map(item => typeof item === 'string' ? item : item?.description)
    .filter((name): name is string => typeof name === 'string' && !!name.trim()).map(name => name.trim()))] : [];

function steamDescription(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const entities: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
  return value.replace(/<[^>]*>/g, ' ').replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (original, entity: string) => {
    if (!entity.startsWith('#')) return entities[entity.toLowerCase()] ?? original;
    const code = entity.toLowerCase().startsWith('#x') ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : original;
  }).replace(/\s+/g, ' ').trim() || null;
}

export function steamMetadata(data: any): GameMetadataData {
  return {
    genres: steamNames(data.genres), developers: steamNames(data.developers), publishers: steamNames(data.publishers),
    // Steam supplies localized dates (including approximate future dates); preserve them verbatim.
    releaseDate: null,
    releaseDateText: typeof data.release_date?.date === 'string' ? data.release_date.date : null,
    description: steamDescription(data.short_description),
    operatingSystems: ['windows', 'mac', 'linux'].filter(system => data.platforms?.[system] === true),
    features: steamNames(data.categories),
    screenshots: Array.isArray(data.screenshots)
      ? [...new Set<string>(data.screenshots.map((item: any) => steamImage(item?.path_full)).filter((url: string | null): url is string => !!url))] : [],
    coverHorizontal: steamImage(data.header_image), coverVertical: null,
  };
}

export const isSteamGame = (game: Game) => game.id.startsWith('steam:');

export function steamAppId(value: string): string | null {
  const input = value.trim();
  if (/^[1-9]\d{0,9}$/.test(input)) return input;
  try {
    const url = new URL(input);
    if (url.protocol !== 'https:' || url.hostname !== 'store.steampowered.com') return null;
    return url.pathname.match(/^\/app\/([1-9]\d{0,9})(?:\/|$)/)?.[1] || null;
  } catch { return null; }
}

export function normalizeSteamGame(appId: string, response: any): Game {
  const result = response?.[appId];
  const data = result?.data;
  if (!result?.success || data?.type !== 'game' || String(data.steam_appid) !== appId || typeof data.name !== 'string') {
    throw new Error('Steam: jogo indisponível ou tipo não suportado.');
  }
  const cents = data.price_overview?.final;
  const price = data.release_date?.coming_soon ? null : data.is_free === true ? 0
    : data.price_overview?.currency === 'EUR' && Number.isSafeInteger(cents) && cents >= 0 ? cents / 100 : null;
  return {
    id: `steam:${appId}`, name: data.name, link: `https://store.steampowered.com/app/${appId}/`,
    price: price === null ? null : `${price.toFixed(2).replace('.', ',')} €`,
    image: steamImage(data.header_image),
    steam: { appId, checkedAt: new Date().toISOString(), available: price !== null, metadata: steamMetadata(data) },
  };
}

export async function fetchSteamGame(appId: string, signal: AbortSignal): Promise<Game> {
  if (!/^[1-9]\d{0,9}$/.test(appId)) throw new Error('Invalid Steam App ID');
  const response = await fetch(`/api/steam/store?appId=${appId}`, { signal });
  if (!response.ok) throw new Error(`Steam HTTP ${response.status}`);
  return normalizeSteamGame(appId, await response.json());
}

export async function searchSteam(query: string, signal: AbortSignal): Promise<{ id: string; name: string }[]> {
  const appId = steamAppId(query);
  if (appId) {
    const game = await fetchSteamGame(appId, signal);
    return [{ id: appId, name: game.name }];
  }
  const response = await fetch(`/api/steam/store?q=${encodeURIComponent(query.trim())}`, { signal });
  if (!response.ok) throw new Error(`Steam HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data.items)) throw new Error('Invalid Steam search response');
  return data.items.filter((item: any) => item.type === 'app' && Number.isSafeInteger(item.id) && item.id > 0 && typeof item.name === 'string')
    .map((item: any) => ({ id: String(item.id), name: item.name }));
}
