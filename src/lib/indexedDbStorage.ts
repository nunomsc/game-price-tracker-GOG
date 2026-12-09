/**
 * IndexedDB Local Storage Engine for Game Price Tracker
 *
 * Provides fast, unlimited local persistence for daily JSON imports,
 * price histories, catalog games, wishlist, and cards with automated deduplication
 * and full backup/restore capability — zero blocking localStorage JSON serialization.
 */

import { Game } from '../data/gamesData';
import { ACQUIRED_KEY, readAcquiredGames } from './acquiredGames';
import { PriceHistory } from './supabaseSim';

const DB_NAME = 'GamePriceTrackerDB';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

export const getIndexedDB = (): Promise<IDBDatabase> => {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not supported in this browser environment.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      if (!db.objectStoreNames.contains('custom_prices')) {
        db.createObjectStore('custom_prices', { keyPath: 'gameId' });
      }
      if (!db.objectStoreNames.contains('tracked_games')) {
        db.createObjectStore('tracked_games', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('wishlist')) {
        db.createObjectStore('wishlist', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('cards')) {
        db.createObjectStore('cards', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };

    request.onsuccess = (event) => {
      resolve((event.target as IDBOpenDBRequest).result);
    };

    request.onerror = (event) => {
      reject((event.target as IDBOpenDBRequest).error);
    };
  });

  return dbPromise;
};

// Fast ISO YYYY-MM-DD date comparator (avoids allocating Date objects in hot loops)
export const compareDateStrings = (a: string, b: string): number => {
  if (a === b) return 0;
  if (a.length === 10 && b.length === 10 && a[4] === '-' && b[4] === '-') {
    return a < b ? -1 : 1;
  }
  return new Date(a).getTime() - new Date(b).getTime();
};

// Deduplicates by date and sorts ascending; zero-allocation fast-path if already clean
export const normalizePricePoints = (points: PriceHistory[]): PriceHistory[] => {
  if (!points || points.length <= 1) return points || [];

  let isAlreadyClean = true;
  for (let i = 1; i < points.length; i++) {
    if (compareDateStrings(points[i - 1].date, points[i].date) >= 0) {
      isAlreadyClean = false;
      break;
    }
  }
  if (isAlreadyClean) return points;

  const uniqueMap = new Map<string, number>();
  for (let i = 0; i < points.length; i++) {
    uniqueMap.set(points[i].date, points[i].price);
  }

  return Array.from(uniqueMap.entries())
    .map(([date, price]) => ({ date, price }))
    .sort((a, b) => compareDateStrings(a.date, b.date));
};

// In-memory quick lookup caches
let memoryCustomPrices: Record<string, PriceHistory[]> | null = null;
let memoryTrackedGames: Game[] | null = null;

const TRACKED_GAMES_META_KEY = 'tracked_games_list';

/**
 * Loads all custom prices and tracked games from IndexedDB into in-memory caches
 * in a single readonly transaction. Automatically migrates existing data from
 * localStorage once if IndexedDB is empty.
 */
export const initIndexedDBStorage = async (): Promise<{
  customPrices: Record<string, PriceHistory[]>;
  trackedGames: Game[];
}> => {
  try {
    const db = await getIndexedDB();

    const { pricesFromIdb, gamesFromIdb } = await new Promise<{
      pricesFromIdb: Record<string, PriceHistory[]>;
      gamesFromIdb: Game[] | null;
    }>((resolve, reject) => {
      const tx = db.transaction(['custom_prices', 'meta'], 'readonly');
      const pricesStore = tx.objectStore('custom_prices');
      const metaStore = tx.objectStore('meta');

      const pricesReq = pricesStore.getAll();
      const gamesReq = metaStore.get(TRACKED_GAMES_META_KEY);

      let pricesResult: Record<string, PriceHistory[]> = {};
      let gamesResult: Game[] | null = null;

      pricesReq.onsuccess = () => {
        const rows = pricesReq.result || [];
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          if (row && row.gameId && Array.isArray(row.points)) {
            pricesResult[row.gameId] = normalizePricePoints(row.points);
          }
        }
      };

      gamesReq.onsuccess = () => {
        const record = gamesReq.result;
        if (record && Array.isArray(record.games)) {
          gamesResult = record.games;
        }
      };

      tx.oncomplete = () => resolve({ pricesFromIdb: pricesResult, gamesFromIdb: gamesResult });
      tx.onerror = () => reject(tx.error);
    });

    // 1. Custom prices cache + one-time migration from localStorage
    if (Object.keys(pricesFromIdb).length > 0) {
      memoryCustomPrices = pricesFromIdb;
    } else {
      let migratedPrices: Record<string, PriceHistory[]> = {};
      try {
        const localStored = localStorage.getItem('gptracker_custom_prices');
        if (localStored) {
          const parsed = JSON.parse(localStored);
          if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
            migratedPrices = parsed;
            await saveAllPricesToIndexedDB(parsed);
            localStorage.removeItem('gptracker_custom_prices');
          }
        }
      } catch (e) {
        console.warn('Migration of custom_prices from localStorage warning:', e);
      }
      memoryCustomPrices = migratedPrices;
    }

    // 2. Tracked games cache + one-time migration from localStorage
    if (gamesFromIdb !== null) {
      memoryTrackedGames = gamesFromIdb;
    } else {
      let migratedGames: Game[] = [];
      try {
        const localGames = localStorage.getItem('tracked_games');
        if (localGames) {
          const parsedGames = JSON.parse(localGames);
          if (Array.isArray(parsedGames) && parsedGames.length > 0) {
            migratedGames = parsedGames;
            await saveTrackedGamesToIndexedDB(parsedGames);
            localStorage.removeItem('tracked_games');
          }
        }
      } catch (e) {
        console.warn('Migration of tracked_games from localStorage warning:', e);
      }
      memoryTrackedGames = migratedGames;
    }

    return {
      customPrices: memoryCustomPrices,
      trackedGames: memoryTrackedGames
    };
  } catch (err) {
    console.warn('Error initializing IndexedDB storage, using fallback:', err);
    if (memoryCustomPrices === null) {
      try {
        memoryCustomPrices = JSON.parse(localStorage.getItem('gptracker_custom_prices') || '{}');
      } catch {
        memoryCustomPrices = {};
      }
    }
    if (memoryTrackedGames === null) {
      try {
        memoryTrackedGames = JSON.parse(localStorage.getItem('tracked_games') || '[]');
      } catch {
        memoryTrackedGames = [];
      }
    }
    return {
      customPrices: memoryCustomPrices,
      trackedGames: memoryTrackedGames
    };
  }
};

/**
 * Synchronous in-memory lookup of custom prices for fast UI rendering.
 */
export const getMemoryCustomPrices = (): Record<string, PriceHistory[]> => {
  if (memoryCustomPrices === null) {
    try {
      const raw = localStorage.getItem('gptracker_custom_prices');
      memoryCustomPrices = raw ? JSON.parse(raw) : {};
    } catch {
      memoryCustomPrices = {};
    }
  }
  return memoryCustomPrices!;
};

/**
 * Synchronous in-memory lookup of tracked games.
 */
export const getMemoryTrackedGames = (): Game[] => {
  if (memoryTrackedGames === null) {
    try {
      const raw = localStorage.getItem('tracked_games');
      memoryTrackedGames = raw ? JSON.parse(raw) : [];
    } catch {
      memoryTrackedGames = [];
    }
  }
  return memoryTrackedGames!;
};

/**
 * Persists the tracked games catalog to IndexedDB without blocking localStorage.
 */
export const saveTrackedGamesToIndexedDB = async (games: Game[]): Promise<void> => {
  memoryTrackedGames = games;
  try {
    const db = await getIndexedDB();
    const tx = db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put({ key: TRACKED_GAMES_META_KEY, games });
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Failed saving tracked_games to IndexedDB:', err);
  }
};

/**
 * Saves all prices to IndexedDB using a single high-throughput transaction.
 */
export const saveAllPricesToIndexedDB = async (prices: Record<string, PriceHistory[]>): Promise<void> => {
  const normalizedPrices: Record<string, PriceHistory[]> = {};
  for (const [gameId, points] of Object.entries(prices)) {
    normalizedPrices[gameId] = normalizePricePoints(points);
  }
  memoryCustomPrices = normalizedPrices;

  try {
    const db = await getIndexedDB();
    const tx = db.transaction('custom_prices', 'readwrite');
    const store = tx.objectStore('custom_prices');

    for (const [gameId, points] of Object.entries(normalizedPrices)) {
      store.put({ gameId, points });
    }

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Failed saving prices to IndexedDB:', err);
  }
};

/**
 * Batch updates or adds new prices from daily JSON imports into IndexedDB.
 * Deduplicates price points on identical dates with O(N) fast-path sorting.
 */
export const batchSavePricesToIndexedDB = async (
  updates: { gameId: string; price: number }[],
  date: string
): Promise<void> => {
  const currentPrices = { ...getMemoryCustomPrices() };
  const modifiedEntries: { gameId: string; points: PriceHistory[] }[] = [];

  for (let i = 0; i < updates.length; i++) {
    const { gameId, price } = updates[i];
    const existing = currentPrices[gameId] ? normalizePricePoints(currentPrices[gameId]) : undefined;
    let updatedPoints: PriceHistory[];

    if (!existing || existing.length === 0) {
      updatedPoints = [{ date, price }];
    } else {
      // Fast-path: check if date is strictly newer than the last recorded date
      const last = existing[existing.length - 1];
      if (compareDateStrings(date, last.date) > 0) {
        updatedPoints = [...existing, { date, price }];
      } else {
        updatedPoints = existing.filter((p) => p.date !== date);
        updatedPoints.push({ date, price });
        updatedPoints.sort((a, b) => compareDateStrings(a.date, b.date));
      }
    }

    currentPrices[gameId] = updatedPoints;
    modifiedEntries.push({ gameId, points: updatedPoints });
  }

  memoryCustomPrices = currentPrices;

  try {
    const db = await getIndexedDB();
    const tx = db.transaction('custom_prices', 'readwrite');
    const store = tx.objectStore('custom_prices');

    for (let i = 0; i < modifiedEntries.length; i++) {
      store.put(modifiedEntries[i]);
    }

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Error saving batch to IndexedDB:', err);
  }
};

/**
 * Single game price point save to IndexedDB
 */
export const saveSinglePriceToIndexedDB = async (
  gameId: string,
  date: string,
  price: number
): Promise<void> => {
  const currentPrices = { ...getMemoryCustomPrices() };
  const existing = currentPrices[gameId] ? currentPrices[gameId].filter((p) => p.date !== date) : [];
  existing.push({ date, price });
  existing.sort((a, b) => compareDateStrings(a.date, b.date));
  currentPrices[gameId] = existing;
  memoryCustomPrices = currentPrices;

  try {
    const db = await getIndexedDB();
    const tx = db.transaction('custom_prices', 'readwrite');
    tx.objectStore('custom_prices').put({ gameId, points: existing });
  } catch (err) {
    console.warn('Error saving single price to IndexedDB:', err);
  }
};

/**
 * Single game price point delete from IndexedDB
 */
export const deleteSinglePriceFromIndexedDB = async (gameId: string, date: string): Promise<void> => {
  const currentPrices = { ...getMemoryCustomPrices() };
  if (!currentPrices[gameId]) return;
  const filtered = currentPrices[gameId].filter((p) => p.date !== date);
  currentPrices[gameId] = filtered;
  memoryCustomPrices = currentPrices;

  try {
    const db = await getIndexedDB();
    const tx = db.transaction('custom_prices', 'readwrite');
    tx.objectStore('custom_prices').put({ gameId, points: filtered });
  } catch (err) {
    console.warn('Error deleting single price from IndexedDB:', err);
  }
};

/**
 * Returns storage analytics & statistics for user visibility
 */
export interface StorageStats {
  trackedGamesCount: number;
  priceHistoriesCount: number;
  totalPricePointsCount: number;
  storageQuotaEstimatedMB: string | null;
  storageUsedEstimatedMB: string | null;
}

export const getStorageStats = async (games: Game[]): Promise<StorageStats> => {
  const customPrices = getMemoryCustomPrices();
  const gameIds = Object.keys(customPrices);
  let totalPoints = 0;
  for (let i = 0; i < gameIds.length; i++) {
    totalPoints += (customPrices[gameIds[i]] || []).length;
  }

  let quotaMB: string | null = null;
  let usedMB: string | null = null;

  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      if (estimate.usage !== undefined) {
        usedMB = (estimate.usage / (1024 * 1024)).toFixed(2);
      }
      if (estimate.quota !== undefined) {
        quotaMB = (estimate.quota / (1024 * 1024)).toFixed(0);
      }
    } catch {}
  }

  return {
    trackedGamesCount: games.length,
    priceHistoriesCount: gameIds.length,
    totalPricePointsCount: totalPoints,
    storageQuotaEstimatedMB: quotaMB,
    storageUsedEstimatedMB: usedMB
  };
};

/**
 * 1-Click Backup Export
 * Produces a full portable JSON file with all games, custom price history records, wishlist, and cards.
 */
export const exportFullBackup = async (): Promise<{ filename: string; jsonContent: string }> => {
  const customPrices = getMemoryCustomPrices();
  const games = getMemoryTrackedGames();
  const wishlist = JSON.parse(localStorage.getItem('gptracker_wishlist') || '[]');
  const cards = JSON.parse(localStorage.getItem('gptracker_cards') || '[]');

  const backupData = {
    app: 'Game Price Tracker',
    version: '2.0.0',
    exportDate: new Date().toISOString(),
    stats: {
      totalGames: games.length,
      gamesWithHistory: Object.keys(customPrices).length,
      wishlistItems: wishlist.length,
      cards: cards.length
    },
    data: {
      games,
      customPrices,
      wishlist,
      acquired: readAcquiredGames(),
      cards
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const filename = `game-price-tracker-backup-${todayStr}.json`;
  const jsonContent = JSON.stringify(backupData);

  // Trigger browser download
  const blob = new Blob([jsonContent], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return { filename, jsonContent };
};

/**
 * 1-Click Backup Restore
 * Imports a previous full backup JSON, restores all stores and caches, and triggers live updates.
 */
export const restoreFullBackup = async (
  backupJsonText: string
): Promise<{ success: boolean; message: string; stats?: any }> => {
  try {
    const parsed = JSON.parse(backupJsonText);

    let importedPrices: Record<string, PriceHistory[]> = {};
    let importedGames: Game[] = [];
    let importedWishlist: any[] = [];
    let importedCards: any[] = [];

    if (parsed.app === 'Game Price Tracker' && parsed.data) {
      importedPrices = parsed.data.customPrices || {};
      importedGames = parsed.data.games || [];
      importedWishlist = parsed.data.wishlist || [];
      importedCards = parsed.data.cards || [];
    } else if (parsed.customPrices || parsed.prices) {
      importedPrices = parsed.customPrices || parsed.prices;
      importedGames = parsed.games || [];
    } else if (typeof parsed === 'object' && !Array.isArray(parsed)) {
      importedPrices = parsed;
    }

    await saveAllPricesToIndexedDB(importedPrices);

    if (parsed.app === 'Game Price Tracker' && Array.isArray(parsed.data?.acquired)) {
      localStorage.setItem(ACQUIRED_KEY, JSON.stringify(parsed.data.acquired));
      window.dispatchEvent(new Event('gptracker_acquired_changed'));
    }

    if (importedGames.length > 0) {
      await saveTrackedGamesToIndexedDB(importedGames);
    }
    if (importedWishlist.length > 0) {
      localStorage.setItem('gptracker_wishlist', JSON.stringify(importedWishlist));
    }
    if (importedCards.length > 0) {
      localStorage.setItem('gptracker_cards', JSON.stringify(importedCards));
    }

    window.dispatchEvent(
      new CustomEvent('supabase_realtime_sync', {
        detail: {
          table: 'price_history',
          payload: { backupRestored: true }
        }
      })
    );

    return {
      success: true,
      message: `Cópia de segurança restaurada com sucesso! (${Object.keys(importedPrices).length} jogos com histórico)`,
      stats: {
        games: importedGames.length,
        priceHistories: Object.keys(importedPrices).length
      }
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Erro ao restaurar cópia de segurança: ${err?.message || 'Formato JSON inválido.'}`
    };
  }
};

/**
 * Clears all local IndexedDB and localStorage data completely.
 */
export const clearAllIndexedDBData = async (): Promise<void> => {
  memoryCustomPrices = {};
  memoryTrackedGames = [];
  localStorage.removeItem('tracked_games');
  localStorage.removeItem('gptracker_custom_prices');
  localStorage.setItem('gptracker_wishlist', JSON.stringify([]));
  localStorage.removeItem(ACQUIRED_KEY);
  window.dispatchEvent(new Event('gptracker_acquired_changed'));
  localStorage.setItem('gptracker_cards', JSON.stringify([]));

  try {
    const db = await getIndexedDB();
    const tx = db.transaction(['custom_prices', 'tracked_games', 'wishlist', 'cards', 'meta'], 'readwrite');
    tx.objectStore('custom_prices').clear();
    tx.objectStore('tracked_games').clear();
    tx.objectStore('wishlist').clear();
    tx.objectStore('cards').clear();
    tx.objectStore('meta').delete(TRACKED_GAMES_META_KEY);
    await new Promise<void>((resolve) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (e) {
    console.warn('Clear IndexedDB warning:', e);
  }

  window.dispatchEvent(
    new CustomEvent('supabase_realtime_sync', {
      detail: {
        table: 'price_history',
        payload: { cleared: true }
      }
    })
  );
};
