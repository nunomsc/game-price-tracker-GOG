export interface AcquiredGame { userId: string; gameId: string; acquiredAt: string }
export const ACQUIRED_KEY = 'gptracker_acquired';

export function readAcquiredGames(): AcquiredGame[] {
  const parsed = JSON.parse(localStorage.getItem(ACQUIRED_KEY) || '[]');
  return Array.isArray(parsed) ? parsed.filter(item => typeof item?.userId === 'string' && typeof item?.gameId === 'string') : [];
}

export function setGameAcquired(userId: string, gameId: string, acquired: boolean) {
  const records = readAcquiredGames().filter(item => item.userId !== userId || item.gameId !== gameId);
  if (acquired) records.push({ userId, gameId, acquiredAt: new Date().toISOString() });
  localStorage.setItem(ACQUIRED_KEY, JSON.stringify(records));
  window.dispatchEvent(new Event('gptracker_acquired_changed'));
}
