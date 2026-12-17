import type { Game } from '../data/gamesData';

export function withCurrentPrices(
  games: Game[],
  histories: Record<string, { date: string; price: number }[]>
): Game[] {
  return games.map(game => {
    if (game.steam?.available === false) return { ...game, price: null };
    let latest: { date: string; price: number } | undefined;
    for (const point of histories[game.id] || []) {
      if (!Number.isFinite(point.price) || !Number.isFinite(Date.parse(point.date))) continue;
      if (!latest || Date.parse(point.date) >= Date.parse(latest.date)) latest = point;
    }
    return { ...game, price: latest ? `${latest.price.toFixed(2).replace('.', ',')} €` : null };
  });
}
