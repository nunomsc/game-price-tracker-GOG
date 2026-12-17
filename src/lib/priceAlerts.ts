export interface PriceAlert {
  userId: string;
  gameId: string;
  target: number;
  reached: boolean;
}

export const PRICE_ALERTS_KEY = 'gptracker_price_alerts';
export const PRICE_ALERTS_EVENT = 'gptracker_price_alerts_changed';

export function parseTargetPrice(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const amount = Number(normalized);
  return Number.isSafeInteger(Math.round(amount * 100)) ? amount : null;
}

export function readPriceAlerts(): PriceAlert[] {
  const value = JSON.parse(localStorage.getItem(PRICE_ALERTS_KEY) || '[]');
  if (!Array.isArray(value)) throw new Error('Invalid price alerts');
  return value.filter(item => typeof item?.userId === 'string' && typeof item?.gameId === 'string'
    && Number.isFinite(item.target) && item.target >= 0 && typeof item.reached === 'boolean');
}

export function setPriceAlert(userId: string, gameId: string, target: number | null) {
  if (target !== null && (!Number.isFinite(target) || target < 0)) throw new Error('Invalid target');
  const alerts = readPriceAlerts();
  const old = alerts.find(item => item.userId === userId && item.gameId === gameId);
  const next = alerts.filter(item => item !== old);
  if (target !== null) next.push({ userId, gameId, target, reached: old?.target === target ? old.reached : false });
  localStorage.setItem(PRICE_ALERTS_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(PRICE_ALERTS_EVENT));
}

// Only observed current prices are supplied; missing prices never count as free.
export function evaluatePriceAlerts(
  alerts: PriceAlert[], userId: string,
  prices: Map<string, number>, eligible: Set<string>
): { alerts: PriceAlert[]; triggered: PriceAlert[] } {
  const triggered: PriceAlert[] = [];
  const next = alerts.map(alert => {
    const price = prices.get(alert.gameId);
    if (alert.userId !== userId || !eligible.has(alert.gameId) || price === undefined || !Number.isFinite(price) || price < 0) return alert;
    const reached = Math.round(price * 100) <= Math.round(alert.target * 100);
    if (reached && !alert.reached) triggered.push(alert);
    return { ...alert, reached };
  });
  return { alerts: next, triggered };
}

export function checkPriceAlerts(userId: string, games: { id: string; name: string; price: string | null }[], eligible: Set<string>, language: 'pt' | 'en') {
  const prices = new Map<string, number>();
  for (const game of games) {
    if (game.price === null) continue;
    const price = parseTargetPrice(game.price.replace('€', '').trim());
    if (price !== null) prices.set(game.id, price);
  }
  const previous = readPriceAlerts();
  const result = evaluatePriceAlerts(previous, userId, prices, eligible);
  const notifications = JSON.parse(localStorage.getItem('gptracker_notifications') || '[]');
  const money = (value: number) => new Intl.NumberFormat(language === 'pt' ? 'pt-PT' : 'en-IE', { style: 'currency', currency: 'EUR' }).format(value);
  for (const alert of result.triggered) {
    const name = games.find(game => game.id === alert.gameId)?.name || alert.gameId;
    notifications.push({
      id: crypto.randomUUID(), userId, gameId: alert.gameId, type: 'price_drop', read: false, localPriceAlert: true,
      createdAt: new Date().toISOString(),
      title: language === 'pt' ? 'Preço-alvo atingido!' : 'Target price reached!',
      message: language === 'pt'
        ? `${name} está a ${money(prices.get(alert.gameId)!)}. O seu alvo é ${money(alert.target)}.`
        : `${name} is ${money(prices.get(alert.gameId)!)}. Your target is ${money(alert.target)}.`,
    });
  }
  if (result.triggered.length) localStorage.setItem('gptracker_notifications', JSON.stringify(notifications));
  if (JSON.stringify(previous) !== JSON.stringify(result.alerts)) localStorage.setItem(PRICE_ALERTS_KEY, JSON.stringify(result.alerts));
  if (result.triggered.length) window.dispatchEvent(new CustomEvent('supabase_realtime_sync', { detail: { table: 'notifications', payload: { type: 'REFRESH' } } }));
}
