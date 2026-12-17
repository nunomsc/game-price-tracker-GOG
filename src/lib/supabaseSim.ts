/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Simulated Supabase Client for AI Studio Sandbox Environment
// This emulates the @supabase/supabase-js API, saving data directly
// to localStorage and broadcasting mutations in real-time via CustomEvents.

import { GAMES_DATA, Game } from '../data/gamesData';
import { db, auth } from './firebase';
import { 
  collection, 
  getDocs, 
  doc, 
  getDoc,
  setDoc, 
  deleteDoc, 
  updateDoc 
} from 'firebase/firestore';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Circuit breaker & Quota detection to prevent write stream exhaustion
let isFirestoreQuotaExceeded = false;
let hasWarnedQuota = false;

export const isQuotaError = (err: any): boolean => {
  if (!err) return false;
  const msg = (err?.message || String(err)).toLowerCase();
  const code = (err?.code || '').toLowerCase();
  return (
    code.includes('resource-exhausted') ||
    msg.includes('quota limit exceeded') ||
    msg.includes('resource-exhausted') ||
    msg.includes('exhausted maximum allowed queued writes') ||
    msg.includes('quota exceeded') ||
    msg.includes('maximum backoff delay')
  );
};

const notifyQuotaExceededOnce = () => {
  if (!hasWarnedQuota) {
    hasWarnedQuota = true;
    console.warn(
      "[Game Price Tracker] Firestore write quota limit exceeded for today. " +
      "Switched automatically to local offline-first persistence. All your custom prices, " +
      "wishlists, and cards remain fully saved and functional in your browser storage."
    );
  }
};

export const safeFirestoreSetDoc = async (docRef: any, data: any, options?: any) => {
  if (isFirestoreQuotaExceeded) return;
  try {
    if (options) {
      await setDoc(docRef, data, options);
    } else {
      await setDoc(docRef, data);
    }
  } catch (err: any) {
    if (isQuotaError(err)) {
      isFirestoreQuotaExceeded = true;
      notifyQuotaExceededOnce();
    } else {
      console.warn("Firestore setDoc warning:", err);
    }
  }
};

export const safeFirestoreDeleteDoc = async (docRef: any) => {
  if (isFirestoreQuotaExceeded) return;
  try {
    await deleteDoc(docRef);
  } catch (err: any) {
    if (isQuotaError(err)) {
      isFirestoreQuotaExceeded = true;
      notifyQuotaExceededOnce();
    } else {
      console.warn("Firestore deleteDoc warning:", err);
    }
  }
};

const getChunkId = (gameId: string): string => {
  let hash = 0;
  for (let i = 0; i < gameId.length; i++) {
    hash = gameId.charCodeAt(i) + ((hash << 5) - hash);
  }
  const chunkIndex = Math.abs(hash) % 20; // 20 chunks keeps each chunk under 150KB
  return `chunk_${chunkIndex}`;
};

const syncChunkToFirestore = async (gameId: string, customPrices: Record<string, any[]>) => {
  if (isFirestoreQuotaExceeded) return;
  try {
    const chunkId = getChunkId(gameId);
    const chunkPrices: Record<string, any[]> = {};
    for (const [key, val] of Object.entries(customPrices)) {
      if (getChunkId(key) === chunkId) {
        chunkPrices[key] = val;
      }
    }
    await safeFirestoreSetDoc(doc(db, 'custom_prices', chunkId), { prices: chunkPrices });
  } catch (err) {
    if (isQuotaError(err)) {
      isFirestoreQuotaExceeded = true;
      notifyQuotaExceededOnce();
    } else {
      console.warn(`Error syncing chunk for game ${gameId} to Firestore:`, err);
    }
  }
};

const syncChunksToFirestoreBatch = async (affectedGameIds: string[], customPrices: Record<string, any[]>) => {
  if (isFirestoreQuotaExceeded) return;
  try {
    const affectedChunks = new Set<string>();
    affectedGameIds.forEach(id => {
      affectedChunks.add(getChunkId(id));
    });

    const chunkPromises = Array.from(affectedChunks).map(async chunkId => {
      const chunkPrices: Record<string, any[]> = {};
      for (const [key, val] of Object.entries(customPrices)) {
        if (getChunkId(key) === chunkId) {
          chunkPrices[key] = val;
        }
      }
      await safeFirestoreSetDoc(doc(db, 'custom_prices', chunkId), { prices: chunkPrices });
    });

    await Promise.all(chunkPromises);
  } catch (err) {
    if (isQuotaError(err)) {
      isFirestoreQuotaExceeded = true;
      notifyQuotaExceededOnce();
    } else {
      console.warn("Error syncing batch chunks to Firestore:", err);
    }
  }
};

export interface PriceHistory {
  date: string;
  price: number;
}

export interface InfoCard {
  id: string;
  gameId: string;
  title: string;
  content: string;
  createdAt: string;
}

export interface WishlistItem {
  id: string;
  userId: string;
  gameId: string;
  addedAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'price_drop' | 'wishlist' | 'info' | 'system';
  read: boolean;
  createdAt: string;
}

// Generate deterministic price histories based on the game's ID and current price
const parsePrice = (priceStr: string | null): number => {
  if (!priceStr) return 0;
  const match = priceStr.replace(',', '.').match(/[\d.]+/);
  return match ? parseFloat(match[0]) : 0;
};

export const generatePriceHistory = (gameId: string, currentPriceStr: string | null): PriceHistory[] => {
  const currentPrice = parsePrice(currentPriceStr);
  if (currentPrice === 0) {
    return [
      { date: '2026-02-01', price: 0 },
      { date: '2026-03-01', price: 0 },
      { date: '2026-04-01', price: 0 },
      { date: '2026-05-01', price: 0 },
      { date: '2026-06-01', price: 0 },
      { date: '2026-07-01', price: 0 }
    ];
  }

  // Create a deterministic hash from gameId
  let hash = 0;
  for (let i = 0; i < gameId.length; i++) {
    hash = gameId.charCodeAt(i) + ((hash << 5) - hash);
  }

  const history: PriceHistory[] = [];
  const dates = ['2026-02-01', '2026-03-01', '2026-04-01', '2026-05-01', '2026-06-01', '2026-07-01'];
  
  dates.forEach((date, index) => {
    if (index === dates.length - 1) {
      history.push({ date, price: currentPrice });
    } else {
      // Vary price deterministically by up to 40%
      const varianceFactor = 0.6 + (Math.abs((hash + index * 13) % 40) / 100);
      const variantPrice = parseFloat((currentPrice * varianceFactor).toFixed(2));
      history.push({ date, price: variantPrice });
    }
  });

  return history;
};

// Initial setup of localStorage DB if not present
const initDatabase = () => {
  if (!localStorage.getItem('gptracker_users')) {
    localStorage.setItem('gptracker_users', JSON.stringify([
      { id: 'user_123', email: 'chenby@google.com', password: 'password123' }
    ]));
  }
  if (!localStorage.getItem('gptracker_session')) {
    localStorage.setItem('gptracker_session', JSON.stringify({
      user: { id: 'user_123', email: 'chenby@google.com' }
    }));
  }
  if (!localStorage.getItem('gptracker_cards')) {
    // Seed some initial information cards for famous games
    const initialCards: InfoCard[] = [
      {
        id: 'card_1',
        gameId: '1456460669', // Baldur's Gate 3
        title: 'Análise Geral / Overview',
        content: 'Um dos maiores RPGs de todos os tempos. Vencedor do prêmio Jogo do Ano (GOTY) de 2023. Oferece imensa liberdade criativa e de escolhas.',
        createdAt: new Date().toISOString()
      },
      {
        id: 'card_2',
        gameId: '1456460669', // Baldur's Gate 3
        title: 'Requisitos Recomendados',
        content: 'Processador: Intel i7 8700K / AMD r5 3600, Memória: 16 GB RAM, GPU: Nvidia RTX 2060 Super / RX 5700 XT.',
        createdAt: new Date().toISOString()
      },
      {
        id: 'card_3',
        gameId: '2093619782', // Cyberpunk 2077
        title: 'Expansão Phantom Liberty',
        content: 'A expansão adiciona uma incrível história de suspense e espionagem militar em uma área totalmente nova chamada Dogtown. Vale muito a pena adquirir!',
        createdAt: new Date().toISOString()
      }
    ];
    localStorage.setItem('gptracker_cards', JSON.stringify(initialCards));
  }
  if (!localStorage.getItem('gptracker_wishlist')) {
    localStorage.setItem('gptracker_wishlist', JSON.stringify([
      { id: 'w_1', userId: 'user_123', gameId: '1456460669', addedAt: new Date().toISOString() },
      { id: 'w_2', userId: 'user_123', gameId: '1207665503', addedAt: new Date().toISOString() }
    ]));
  }
  if (!localStorage.getItem('gptracker_notifications')) {
    localStorage.setItem('gptracker_notifications', JSON.stringify([
      {
        id: 'n_1',
        userId: 'user_123',
        title: 'Alerta de Preço Baixo!',
        message: 'O jogo Baldur\'s Gate 3 está com um preço histórico excelente de 44,99 €!',
        type: 'price_drop',
        read: false,
        createdAt: new Date().toISOString()
      },
      {
        id: 'n_2',
        userId: 'user_123',
        title: 'Bem-vindo ao Game Price Tracker',
        message: 'Acompanhe preços de mais de 1000 jogos e gerencie sua lista de desejos.',
        type: 'system',
        read: false,
        createdAt: new Date().toISOString()
      }
    ]));
  }
};

const syncFromFirestore = async () => {
  // 1. Sync cards
  try {
    const cardsSnapshot = await getDocs(collection(db, 'cards'));
    if (!cardsSnapshot.empty) {
      const cards: any[] = [];
      cardsSnapshot.forEach(docSnap => {
        if (docSnap.id !== 'global_data') {
          cards.push({ id: docSnap.id, ...docSnap.data() });
        }
      });
      localStorage.setItem('gptracker_cards', JSON.stringify(cards));
    }
  } catch (err: any) {
    if (isQuotaError(err)) {
      isFirestoreQuotaExceeded = true;
      notifyQuotaExceededOnce();
    } else {
      console.warn("Firestore sync cards warning (possibly offline/quota):", err);
    }
  }

  // 2. Sync wishlist
  try {
    const wishlistSnapshot = await getDocs(collection(db, 'wishlist'));
    if (!wishlistSnapshot.empty) {
      const wishlist: any[] = [];
      wishlistSnapshot.forEach(docSnap => {
        wishlist.push({ id: docSnap.id, ...docSnap.data() });
      });
      localStorage.setItem('gptracker_wishlist', JSON.stringify(wishlist));
    }
  } catch (err: any) {
    if (isQuotaError(err)) {
      isFirestoreQuotaExceeded = true;
      notifyQuotaExceededOnce();
    } else {
      console.warn("Firestore sync wishlist warning (possibly offline/quota):", err);
    }
  }

  // 3. Sync notifications
  try {
    const notificationsSnapshot = await getDocs(collection(db, 'notifications'));
    if (!notificationsSnapshot.empty) {
      const notifications: any[] = [];
      notificationsSnapshot.forEach(docSnap => {
        notifications.push({ id: docSnap.id, ...docSnap.data() });
      });
      const localAlerts = JSON.parse(localStorage.getItem('gptracker_notifications') || '[]')
        .filter((item: any) => item.localPriceAlert === true && !notifications.some(remote => remote.id === item.id));
      localStorage.setItem('gptracker_notifications', JSON.stringify([...notifications, ...localAlerts]));
    }
  } catch (err: any) {
    if (isQuotaError(err)) {
      isFirestoreQuotaExceeded = true;
      notifyQuotaExceededOnce();
    } else {
      console.warn("Firestore sync notifications warning (possibly offline/quota):", err);
    }
  }

  // 4. Only pull custom_prices from Firestore if local IndexedDB has no cached prices
  const localPrices = getMemoryCustomPrices();
  if (Object.keys(localPrices).length === 0) {
    try {
      const customPricesSnapshot = await getDocs(collection(db, 'custom_prices'));
      const customPrices: Record<string, any[]> = {};
      let hasData = false;

      customPricesSnapshot.forEach(docSnap => {
        const docId = docSnap.id;
        if (docId.startsWith('chunk_')) {
          const chunkPrices = docSnap.data().prices || {};
          Object.assign(customPrices, chunkPrices);
          hasData = true;
        } else if (docId === 'global_data') {
          const globalPrices = docSnap.data().prices || {};
          Object.assign(customPrices, globalPrices);
          hasData = true;
        } else {
          customPrices[docId] = docSnap.data().points || [];
          hasData = true;
        }
      });

      if (hasData) {
        saveCustomPricesToCacheAndStorage(customPrices);
      }
    } catch (err: any) {
      if (isQuotaError(err)) {
        isFirestoreQuotaExceeded = true;
        notifyQuotaExceededOnce();
      } else {
        console.warn("Firestore sync custom prices warning (possibly offline/quota):", err);
      }
    }
  }

  // Dispatch custom event to notify components that database sync is complete
  window.dispatchEvent(new Event('gptracker_db_synced'));
};

initDatabase();
// Run non-blocking background sync after IndexedDB cache has a chance to warm up
setTimeout(() => {
  syncFromFirestore();
}, 100);

// Broadcaster helper for real-time events
const broadcastUpdate = (table: string, payload: any) => {
  const event = new CustomEvent('supabase_realtime_sync', {
    detail: { table, payload }
  });
  window.dispatchEvent(event);
};

export const supabase = {
  auth: {
    signUp: async ({ email, password }: any) => {
      const users = JSON.parse(localStorage.getItem('gptracker_users') || '[]');
      if (users.some((u: any) => u.email === email)) {
        return { data: null, error: { message: 'Este e-mail já está cadastrado.' } };
      }
      const newUser = { id: 'user_' + Math.random().toString(36).substr(2, 9), email, password };
      users.push(newUser);
      localStorage.setItem('gptracker_users', JSON.stringify(users));

      const session = { user: { id: newUser.id, email: newUser.email } };
      localStorage.setItem('gptracker_session', JSON.stringify(session));
      
      // Dispatch authentication status change
      window.dispatchEvent(new Event('gptracker_auth_changed'));

      return { data: session, error: null };
    },

    signInWithPassword: async ({ email, password }: any) => {
      const users = JSON.parse(localStorage.getItem('gptracker_users') || '[]');
      const user = users.find((u: any) => u.email === email && u.password === password);
      if (!user) {
        return { data: null, error: { message: 'Credenciais inválidas ou incorretas.' } };
      }
      const session = { user: { id: user.id, email: user.email } };
      localStorage.setItem('gptracker_session', JSON.stringify(session));
      
      window.dispatchEvent(new Event('gptracker_auth_changed'));
      return { data: session, error: null };
    },

    signOut: async () => {
      localStorage.removeItem('gptracker_session');
      window.dispatchEvent(new Event('gptracker_auth_changed'));
      return { error: null };
    },

    getSession: async () => {
      const session = localStorage.getItem('gptracker_session');
      return { data: session ? JSON.parse(session) : null, error: null };
    },

    onAuthStateChange: (callback: (event: string, session: any) => void) => {
      const handler = () => {
        const session = localStorage.getItem('gptracker_session');
        callback(session ? 'SIGNED_IN' : 'SIGNED_OUT', session ? JSON.parse(session) : null);
      };
      window.addEventListener('gptracker_auth_changed', handler);
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              window.removeEventListener('gptracker_auth_changed', handler);
            }
          }
        }
      };
    }
  },

  from: (table: string) => {
    return {
      select: (queryStr: string = '*') => {
        return {
          eq: (column: string, value: any) => {
            let data: any[] = [];
            if (table === 'games') {
              data = GAMES_DATA;
            } else if (table === 'cards') {
              data = JSON.parse(localStorage.getItem('gptracker_cards') || '[]');
            } else if (table === 'wishlist') {
              data = JSON.parse(localStorage.getItem('gptracker_wishlist') || '[]');
            } else if (table === 'notifications') {
              data = JSON.parse(localStorage.getItem('gptracker_notifications') || '[]');
            }

            const filtered = data.filter((item: any) => item[column] === value);
            return {
              data: filtered,
              error: null,
              order: (sortCol: string, { ascending = true } = {}) => {
                const sorted = [...filtered].sort((a, b) => {
                  if (a[sortCol] < b[sortCol]) return ascending ? -1 : 1;
                  if (a[sortCol] > b[sortCol]) return ascending ? 1 : -1;
                  return 0;
                });
                return { data: sorted, error: null };
              }
            };
          },

          order: (sortCol: string, { ascending = true } = {}) => {
            let data: any[] = [];
            if (table === 'games') {
              data = GAMES_DATA;
            } else if (table === 'cards') {
              data = JSON.parse(localStorage.getItem('gptracker_cards') || '[]');
            } else if (table === 'wishlist') {
              data = JSON.parse(localStorage.getItem('gptracker_wishlist') || '[]');
            } else if (table === 'notifications') {
              data = JSON.parse(localStorage.getItem('gptracker_notifications') || '[]');
            }

            const sorted = [...data].sort((a, b) => {
              if (a[sortCol] < b[sortCol]) return ascending ? -1 : 1;
              if (a[sortCol] > b[sortCol]) return ascending ? 1 : -1;
              return 0;
            });

            return { data: sorted, error: null };
          },

          single: () => {
            let data: any[] = [];
            if (table === 'games') {
              data = GAMES_DATA;
            } else if (table === 'cards') {
              data = JSON.parse(localStorage.getItem('gptracker_cards') || '[]');
            }
            return { data: data.length > 0 ? data[0] : null, error: null };
          },

          then: (onfulfilled: (res: { data: any[]; error: any }) => any) => {
            let data: any[] = [];
            if (table === 'games') {
              data = GAMES_DATA;
            } else if (table === 'cards') {
              data = JSON.parse(localStorage.getItem('gptracker_cards') || '[]');
            } else if (table === 'wishlist') {
              data = JSON.parse(localStorage.getItem('gptracker_wishlist') || '[]');
            } else if (table === 'notifications') {
              data = JSON.parse(localStorage.getItem('gptracker_notifications') || '[]');
            }
            return Promise.resolve(onfulfilled({ data, error: null }));
          }
        };
      },

      insert: async (records: any | any[]) => {
        const arr = Array.isArray(records) ? records : [records];
        
        if (table === 'cards') {
          const cards: InfoCard[] = JSON.parse(localStorage.getItem('gptracker_cards') || '[]');
          const newCards = arr.map(c => ({
            id: 'card_' + Math.random().toString(36).substr(2, 9),
            createdAt: new Date().toISOString(),
            ...c
          }));
          const updated = [...cards, ...newCards];
          localStorage.setItem('gptracker_cards', JSON.stringify(updated));
          
          // Sync with Firestore in background safely
          for (const card of newCards) {
            safeFirestoreSetDoc(doc(db, 'cards', card.id), card);
          }

          broadcastUpdate('cards', { type: 'INSERT', records: newCards });
          return { data: newCards, error: null };
        }

        if (table === 'wishlist') {
          const list: WishlistItem[] = JSON.parse(localStorage.getItem('gptracker_wishlist') || '[]');
          const newItems = arr.map(w => ({
            id: 'w_' + Math.random().toString(36).substr(2, 9),
            addedAt: new Date().toISOString(),
            ...w
          }));
          const updated = [...list, ...newItems];
          localStorage.setItem('gptracker_wishlist', JSON.stringify(updated));
          
          // Sync with Firestore in background safely
          for (const item of newItems) {
            safeFirestoreSetDoc(doc(db, 'wishlist', item.id), item);
          }

          broadcastUpdate('wishlist', { type: 'INSERT', records: newItems });
          return { data: newItems, error: null };
        }

        if (table === 'notifications') {
          const list: NotificationItem[] = JSON.parse(localStorage.getItem('gptracker_notifications') || '[]');
          const newNotifs = arr.map(n => ({
            id: 'n_' + Math.random().toString(36).substr(2, 9),
            createdAt: new Date().toISOString(),
            read: false,
            ...n
          }));
          const updated = [...list, ...newNotifs];
          localStorage.setItem('gptracker_notifications', JSON.stringify(updated));
          
          // Sync with Firestore in background safely
          for (const notif of newNotifs) {
            safeFirestoreSetDoc(doc(db, 'notifications', notif.id), notif);
          }

          broadcastUpdate('notifications', { type: 'INSERT', records: newNotifs });
          return { data: newNotifs, error: null };
        }

        return { data: null, error: { message: 'Inserção não suportada nesta tabela simulada.' } };
      },

      update: (record: any) => {
        return {
          eq: (column: string, value: any) => {
            if (table === 'cards') {
              const cards: InfoCard[] = JSON.parse(localStorage.getItem('gptracker_cards') || '[]');
              let updatedRecord: any = null;
              const updated = cards.map(c => {
                if (c[column as keyof InfoCard] === value) {
                  updatedRecord = { ...c, ...record };
                  return updatedRecord;
                }
                return c;
              });
              localStorage.setItem('gptracker_cards', JSON.stringify(updated));

              // Firestore update
              if (column === 'id' && updatedRecord) {
                safeFirestoreSetDoc(doc(db, 'cards', value), updatedRecord, { merge: true });
              }

              broadcastUpdate('cards', { type: 'UPDATE', records: [updatedRecord] });
              return { data: [updatedRecord], error: null };
            }

            if (table === 'notifications') {
              const notifs: NotificationItem[] = JSON.parse(localStorage.getItem('gptracker_notifications') || '[]');
              const updated = notifs.map(n => {
                if (n[column as keyof NotificationItem] === value) {
                  const updatedNotif = { ...n, ...record };
                  // Firestore update
                  safeFirestoreSetDoc(doc(db, 'notifications', n.id), updatedNotif, { merge: true });
                  return updatedNotif;
                }
                return n;
              });
              localStorage.setItem('gptracker_notifications', JSON.stringify(updated));
              broadcastUpdate('notifications', { type: 'UPDATE', records: updated.filter(n => n[column as keyof NotificationItem] === value) });
              return { data: updated, error: null };
            }

            return { data: null, error: { message: 'Atualização não suportada.' } };
          }
        };
      },

      delete: () => {
        return {
          eq: (column: string, value: any) => {
            if (table === 'cards') {
              const cards: InfoCard[] = JSON.parse(localStorage.getItem('gptracker_cards') || '[]');
              const filtered = cards.filter(c => {
                if (c[column as keyof InfoCard] === value) {
                  // Firestore delete
                  safeFirestoreDeleteDoc(doc(db, 'cards', c.id));
                  return false;
                }
                return true;
              });
              localStorage.setItem('gptracker_cards', JSON.stringify(filtered));
              broadcastUpdate('cards', { type: 'DELETE', value });
              return { data: filtered, error: null };
            }

            if (table === 'wishlist') {
              const list: WishlistItem[] = JSON.parse(localStorage.getItem('gptracker_wishlist') || '[]');
              const filtered = list.filter(w => {
                if (w[column as keyof WishlistItem] === value) {
                  // Firestore delete
                  safeFirestoreDeleteDoc(doc(db, 'wishlist', w.id));
                  return false;
                }
                return true;
              });
              localStorage.setItem('gptracker_wishlist', JSON.stringify(filtered));
              broadcastUpdate('wishlist', { type: 'DELETE', value });
              return { data: filtered, error: null };
            }

            return { data: null, error: { message: 'Exclusão não suportada.' } };
          }
        };
      }
    };
  },

  channel: (channelName: string) => {
    return {
      on: (event: string, filter: any, callback: (payload: any) => void) => {
        const handler = (e: Event) => {
          const detail = (e as CustomEvent).detail;
          if (detail.table === filter.table || filter.event === '*') {
            callback(detail.payload);
          }
        };
        window.addEventListener('supabase_realtime_sync', handler);
        return {
          subscribe: () => {
            return {
              unsubscribe: () => {
                window.removeEventListener('supabase_realtime_sync', handler);
              }
            };
          }
        };
      },
      subscribe: () => {
        return {
          unsubscribe: () => {}
        };
      }
    };
  }
};

import { 
  getMemoryCustomPrices, 
  getMemoryTrackedGames,
  saveAllPricesToIndexedDB,
  batchSavePricesToIndexedDB, 
  saveSinglePriceToIndexedDB, 
  deleteSinglePriceFromIndexedDB,
  normalizePricePoints
} from './indexedDbStorage';

// In-memory cache for custom prices backed by IndexedDB
export const getCustomPricesFromCache = (): Record<string, any[]> => {
  return getMemoryCustomPrices();
};

export const saveCustomPricesToCacheAndStorage = (prices: Record<string, any[]>) => {
  saveAllPricesToIndexedDB(prices);
};

const getGameCurrentPrice = (gameId: string): string | null => {
  const tracked = getMemoryTrackedGames();
  for (let i = 0; i < tracked.length; i++) {
    if (tracked[i].id === gameId) return tracked[i].price;
  }
  const found = GAMES_DATA.find(g => g.id === gameId);
  return found ? found.price : null;
};

// Helper for custom price updates (persisted in local IndexedDB without blocking on Firestore)
export const saveCustomPricePoint = (gameId: string, price: number, date: string) => {
  saveSinglePriceToIndexedDB(gameId, date, price);
  broadcastUpdate('price_history', { gameId, price, date });
};

// Batch saver for JSON import: stores directly in IndexedDB with 0 write limits and instant completion
export const saveCustomPricePointsBatch = async (
  updates: { gameId: string; price: number }[],
  date: string
) => {
  await batchSavePricesToIndexedDB(updates, date);
  broadcastUpdate('price_history', { batch: true, count: updates.length });
};

export const deleteCustomPricePoint = (gameId: string, date: string) => {
  deleteSinglePriceFromIndexedDB(gameId, date);
  broadcastUpdate('price_history', { gameId, action: 'delete', date });
};

export const updateCustomPricePoint = (gameId: string, date: string, price: number) => {
  saveSinglePriceToIndexedDB(gameId, date, price);
  broadcastUpdate('price_history', { gameId, action: 'update', date, price });
};

export const getCustomPriceHistory = (gameId: string, currentPriceStr: string | null): PriceHistory[] => {
  const customPrices = getMemoryCustomPrices();
  const customList = customPrices[gameId];

  if (customList !== undefined) {
    return normalizePricePoints(customList);
  }

  return gameId.startsWith('steam:') ? [] : generatePriceHistory(gameId, currentPriceStr);
};
