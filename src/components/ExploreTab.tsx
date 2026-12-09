/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useDeferredValue, useRef } from 'react';
import { fetchGogCatalog, parseGogPrice, type CatalogProgress } from '../lib/gogCatalog';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, SlidersHorizontal, ArrowUpDown, ExternalLink, Heart, 
  Plus, AlertCircle, Upload, X, FileJson, Gamepad2, Trash2,
  Download, Database, HardDrive, CheckCircle2, RotateCcw
} from 'lucide-react';
import { Game } from '../data/gamesData';
import { LowestPriceBadge } from './LowestPriceBadge';
import { saveCustomPricePointsBatch } from '../lib/supabaseSim';
import { 
  exportFullBackup, 
  restoreFullBackup, 
  getStorageStats, 
  StorageStats,
  getMemoryCustomPrices,
  getMemoryTrackedGames
} from '../lib/indexedDbStorage';

const parseDateFromFilename = (filename: string): string => {
  const normalized = filename.toLowerCase();

  // 1. Replace word month names with numeric equivalents
  const monthsMap: Record<string, string> = {
    janeiro: '01', january: '01', jan: '01',
    fevereiro: '02', february: '02', feb: '02',
    marco: '03', março: '03', march: '03', mar: '03',
    abril: '04', april: '04', apr: '04',
    maio: '05', may: '05',
    junho: '06', june: '06', jun: '06',
    julho: '07', july: '07', jul: '07',
    agosto: '08', august: '08', aug: '08',
    setembro: '09', september: '09', sep: '09',
    outubro: '10', october: '10', oct: '10',
    novembro: '11', november: '11', nov: '11',
    dezembro: '12', december: '12', dec: '12'
  };

  let processedName = normalized;
  Object.keys(monthsMap).forEach(mName => {
    // Match month name surrounded by non-alphanumeric characters, spaces, or start/end of string
    const regex = new RegExp(`([^a-z0-9]|^)${mName}([^a-z0-9]|$)`, 'g');
    processedName = processedName.replace(regex, `$1${monthsMap[mName]}$2`);
  });

  // Normalize separators to hyphens
  const formattedName = processedName.replace(/[._\s]+/g, '-');

  // 2. Try to match 3 groups of digits with separators (e.g. 02-07-2026, 2026_07_02, etc.)
  const sepMatch = formattedName.match(/(\d{1,4})[-]+(\d{1,2})[-]+(\d{1,4})/);
  if (sepMatch) {
    const g1 = parseInt(sepMatch[1], 10);
    const g2 = parseInt(sepMatch[2], 10);
    const g3 = parseInt(sepMatch[3], 10);

    // Case A: Year-Month-Day (g1 is a 4-digit year like 2026)
    if (g1 >= 2000 && g1 <= 2099 && g2 >= 1 && g2 <= 12 && g3 >= 1 && g3 <= 31) {
      const y = String(g1);
      const m = String(g2).padStart(2, '0');
      const d = String(g3).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    // Case B: Day-Month-Year or Month-Day-Year (g3 is a 4-digit year like 2026)
    if (g3 >= 2000 && g3 <= 2099) {
      const y = String(g3);
      // Disambiguate Day and Month
      if (g2 > 12 && g1 >= 1 && g1 <= 12) {
        const m = String(g1).padStart(2, '0');
        const d = String(g2).padStart(2, '0');
        return `${y}-${m}-${d}`;
      }
      if (g1 > 12 && g2 >= 1 && g2 <= 12) {
        const m = String(g2).padStart(2, '0');
        const d = String(g1).padStart(2, '0');
        return `${y}-${m}-${d}`;
      }
      if (g1 >= 1 && g1 <= 31 && g2 >= 1 && g2 <= 12) {
        const m = String(g2).padStart(2, '0');
        const d = String(g1).padStart(2, '0');
        return `${y}-${m}-${d}`;
      }
    }
  }

  // 3. Fall back to the 8-digit compact pattern (e.g. 20260702 or 02072026)
  const compactDigits = processedName.match(/\b(\d{8})\b/);
  if (compactDigits) {
    const digits = compactDigits[1];
    if (digits.startsWith('20')) {
      const y = digits.substring(0, 4);
      const m = digits.substring(4, 6);
      const d = digits.substring(6, 8);
      const mNum = parseInt(m, 10);
      const dNum = parseInt(d, 10);
      if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
        return `${y}-${m}-${d}`;
      }
    } else {
      const y = digits.substring(4, 8);
      if (y.startsWith('20')) {
        const d = digits.substring(0, 2);
        const m = digits.substring(2, 4);
        const mNum = parseInt(m, 10);
        const dNum = parseInt(d, 10);
        if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
          return `${y}-${m}-${d}`;
        }
      }
    }
  }

  // Default to today's date in YYYY-MM-DD
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

interface ExploreTabProps {
  acquiredIds?: string[];
  onMarkAcquired?: (gameId: string) => void;
  games: Game[];
  wishlistIds: string[];
  onToggleWishlist: (gameId: string) => void;
  onOpenDetails: (game: Game) => void;
  language: 'pt' | 'en';
  onImportGames?: (importedGames: Game[]) => void;
  onResetAll?: () => void;
}

export const ExploreTab: React.FC<ExploreTabProps> = ({
  acquiredIds = [],
  onMarkAcquired,
  games,
  wishlistIds,
  onToggleWishlist,
  onOpenDetails,
  language,
  onImportGames,
  onResetAll
}) => {
  const [search, setSearch] = useState('');
  const gogController = useRef<AbortController | null>(null);
  const [gogProgress, setGogProgress] = useState<CatalogProgress | null>(null);
  const [isGogLoading, setIsGogLoading] = useState(false);
  useEffect(() => () => gogController.current?.abort(), []);

  const handleGogImport = async () => {
    if (gogController.current) return;
    const controller = new AbortController();
    gogController.current = controller;
    setIsGogLoading(true);
    setGogProgress(null);
    setImportStatus(null);
    setIsImportOpen(true);
    setIsConfirmingReset(false);
    try {
      const collected = await fetchGogCatalog(controller.signal, setGogProgress);
      controller.signal.throwIfAborted();
      const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon' }).format(new Date());
      const merged = new Map(getMemoryTrackedGames().map(game => [game.id, game]));
      const prices: { gameId: string; price: number }[] = [];
      for (const game of collected) {
        const existing = merged.get(game.id);
        const customCover = existing?.image && existing.image !== existing.gog?.coverHorizontal;
        merged.set(game.id, { ...existing, ...game, image: customCover ? existing.image : game.image });
        const price = parseGogPrice(game.price);
        if (price !== null) prices.push({ gameId: game.id, price });
      }
      await saveCustomPricePointsBatch(prices, date);
      await onImportGames?.([...merged.values()]);
      setImportStatus({ type: 'success', message: language === 'pt'
        ? `GOG atualizada: ${collected.length} jogos e ${prices.length} preços para ${date}.`
        : `GOG updated: ${collected.length} games and ${prices.length} prices for ${date}.` });
    } catch (error) {
      setImportStatus({ type: 'error', message: controller.signal.aborted
        ? (language === 'pt' ? 'Recolha cancelada. Nenhum preço importado.' : 'Collection cancelled. No prices imported.')
        : (language === 'pt' ? 'Não foi possível atualizar da GOG. Tente novamente. ' : 'Could not update from GOG. Please try again. ') + (error instanceof Error ? error.message : '') });
    } finally {
      gogController.current = null;
      setIsGogLoading(false);
    }
  };
  const [filterPrice, setFilterPrice] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('name-asc');
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  useEffect(() => setPageInput(String(page)), [page]);
  const [isConfirmingReset, setIsConfirmingReset] = useState(false);
  const itemsPerPage = 16;

  const [priceSyncVersion, setPriceSyncVersion] = useState(0);
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    const handleSync = (e: any) => {
      if (e.detail?.table === 'price_history' || e.detail?.table === 'all') {
        setPriceSyncVersion(v => v + 1);
      }
    };
    window.addEventListener('supabase_realtime_sync', handleSync);
    return () => window.removeEventListener('supabase_realtime_sync', handleSync);
  }, []);

  const importedGameIds = useMemo(() => {
    const customPrices = getMemoryCustomPrices();
    const ids = new Set<string>();
    for (const id of Object.keys(customPrices)) {
      if (customPrices[id] && customPrices[id].length > 0) {
        ids.add(id);
      }
    }
    return ids;
  }, [games, priceSyncVersion]);

  const wishlistSet = useMemo(() => new Set(wishlistIds), [wishlistIds]);

  const t = {
    pt: {
      searchPlaceholder: 'Buscar mais de 1000 jogos por nome...',
      all: 'Todos os Jogos',
      free: 'Grátis / Demos',
      under5: 'Até 5,00 €',
      under15: '5,00 € - 15,00 €',
      over15: 'Mais de 15,00 €',
      soon: 'Em Breve',
      sortByLabel: 'Ordenar por',
      nameAsc: 'Nome (A - Z)',
      nameDesc: 'Nome (Z - A)',
      priceAsc: 'Preço (Menor - Maior)',
      priceDesc: 'Preço (Maior - Menor)',
      resultsCount: 'jogos encontrados',
      emptyResults: 'Nenhum jogo encontrado para os filtros selecionados.',
      freeBadge: 'GRÁTIS',
      soonBadge: 'EM BREVE',
      demoBadge: 'DEMO',
      noPriceBadge: 'SEM PREÇO',
      wishlistTooltipAdd: 'Adicionar à lista',
      wishlistTooltipRemove: 'Remover da lista',
      pageLabel: 'Página',
      next: 'Próxima',
      prev: 'Anterior',
      viewDetails: 'Ver Detalhes',
      importBtn: 'Importar / Backup JSON',
      importTitle: 'Importações Diárias & Cópia de Segurança',
      importSub: 'Importe ficheiros diários sem limites de quota no IndexedDB local. Exporte ou restaure backups em 1 clique.',
      importSuccess: 'Sucesso! Foram importados os preços de {count} jogos para a data {date} no histórico.',
      importError: 'Erro ao analisar o ficheiro JSON. Verifique o formato.',
      importPlaceholder: 'Clique ou arraste o ficheiro JSON diário aqui para atualizar',
      clearBtn: 'Limpar Tudo e Reiniciar',
      clearConfirm: 'Tem certeza de que deseja limpar todos os dados e o histórico de preços? Esta ação reiniciará a aplicação vazia para uma nova importação.',
      emptyCatalog: 'O seu catálogo está vazio!',
      emptyCatalogSub: 'Clique no botão "Importar JSON" acima e carregue o seu ficheiro diário de preços para começar.',
      backupExportBtn: 'Exportar Backup Completo (.json)',
      backupRestoreBtn: 'Restaurar Backup (.json)',
      backupExportSuccess: 'Cópia de segurança descarregada com sucesso!',
      storageBadge: 'Motor IndexedDB Local',
      storageSub: 'Armazenamento ilimitado no navegador (100% gratuito, offline e sem limites de quota)',
      statsTracked: 'Jogos Catalogados',
      statsHistories: 'Jogos c/ Histórico',
      statsPoints: 'Preços Gravados',
      storageUsed: 'Espaço em Disco Usado'
    },
    en: {
      searchPlaceholder: 'Search over 1000 games by name...',
      all: 'All Games',
      free: 'Free / Demos',
      under5: 'Under 5.00 €',
      under15: '5.00 € - 15.00 €',
      over15: 'Over 15.00 €',
      soon: 'Coming Soon',
      sortByLabel: 'Sort by',
      nameAsc: 'Name (A - Z)',
      nameDesc: 'Name (Z - A)',
      priceAsc: 'Price (Low - High)',
      priceDesc: 'Price (High - Low)',
      resultsCount: 'games found',
      emptyResults: 'No games found for the selected filters.',
      freeBadge: 'FREE',
      soonBadge: 'SOON',
      demoBadge: 'DEMO',
      noPriceBadge: 'NO PRICE',
      wishlistTooltipAdd: 'Add to wishlist',
      wishlistTooltipRemove: 'Remove from wishlist',
      pageLabel: 'Page',
      next: 'Next',
      prev: 'Previous',
      viewDetails: 'View Details',
      importBtn: 'Import / Backup JSON',
      importTitle: 'Daily Imports & Backup Management',
      importSub: 'Import daily JSONs without quota limits directly into local IndexedDB. Export or restore backups in 1 click.',
      importSuccess: 'Success! Imported prices for {count} games for the date {date} in the history.',
      importError: 'Error parsing the JSON file. Please check the format.',
      importPlaceholder: 'Click or drag daily JSON file here to update',
      clearBtn: 'Clear All & Restart',
      clearConfirm: 'Are you sure you want to clear all imported data and price histories? This will reset the application empty for a new import.',
      emptyCatalog: 'Your catalog is empty!',
      emptyCatalogSub: 'Click the "Import JSON" button above and load your daily price file to begin.',
      backupExportBtn: 'Export Full Backup (.json)',
      backupRestoreBtn: 'Restore Backup (.json)',
      backupExportSuccess: 'Backup file downloaded successfully!',
      storageBadge: 'Local IndexedDB Storage',
      storageSub: 'Unlimited browser storage (100% free, offline-first, no quota limits)',
      statsTracked: 'Catalog Games',
      statsHistories: 'Games with History',
      statsPoints: 'Recorded Prices',
      storageUsed: 'Storage Used'
    }
  }[language];

  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [storageStats, setStorageStats] = useState<StorageStats | null>(null);

  const refreshStats = async () => {
    try {
      const stats = await getStorageStats(games);
      setStorageStats(stats);
    } catch {}
  };

  useEffect(() => {
    if (isImportOpen) {
      refreshStats();
    }
  }, [games, isImportOpen, priceSyncVersion]);

  const handleExportBackup = async () => {
    try {
      const { filename } = await exportFullBackup();
      setImportStatus({
        type: 'success',
        message: `${t.backupExportSuccess} (${filename})`
      });
      refreshStats();
    } catch (err: any) {
      setImportStatus({
        type: 'error',
        message: `Erro ao exportar backup: ${err?.message || 'Falha inesperada'}`
      });
    }
  };

  const handleRestoreBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const result = await restoreFullBackup(text);
        if (result.success) {
          setImportStatus({
            type: 'success',
            message: result.message
          });
          const restoredGames = getMemoryTrackedGames();
          if (restoredGames.length > 0 && onImportGames) {
            onImportGames(restoredGames);
          }
          refreshStats();
        } else {
          setImportStatus({
            type: 'error',
            message: result.message
          });
        }
      } catch (err) {
        setImportStatus({
          type: 'error',
          message: t.importError
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleJsonImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileDate = parseDateFromFilename(file.name);

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);
        
        let updatedCount = 0;
        const updatedGames = [...games];
        // Build O(1) index map to avoid O(N^2) findIndex scans on large JSON imports
        const gameIndexMap = new Map<string, number>();
        for (let i = 0; i < updatedGames.length; i++) {
          gameIndexMap.set(updatedGames[i].id, i);
        }

        const batchUpdates: { gameId: string; price: number }[] = [];

        if (Array.isArray(parsed)) {
          for (let i = 0; i < parsed.length; i++) {
            const item = parsed[i];
            if (item && typeof item === 'object') {
              const id = String(item.id || item.gameId || item.game_id || item.uid || '');
              const priceVal = item.price !== undefined ? item.price : item.price_value;
              
              if (id) {
                const index = gameIndexMap.get(id);
                let priceStr: string | null = null;
                if (priceVal !== null && priceVal !== undefined) {
                  if (typeof priceVal === 'number') {
                    priceStr = `${priceVal.toFixed(2).replace('.', ',')} €`;
                  } else {
                    priceStr = String(priceVal);
                  }
                }

                const numericPrice = getNumericPrice(priceStr);
                batchUpdates.push({ gameId: id, price: numericPrice });

                if (index !== undefined) {
                  const existing = updatedGames[index];
                  updatedGames[index] = { 
                    ...existing, 
                    price: priceStr,
                    name: item.name || item.title || existing.name,
                    link: item.link || item.url || existing.link,
                    image: item.image || item.imageUrl || item.cover || existing.image
                  };
                  updatedCount++;
                } else {
                  const name = item.name || item.title || `Game ${id}`;
                  const link = item.link || item.url || `https://www.gog.com/en/game/${id}`;
                  const image = item.image || item.imageUrl || item.cover || null;
                  gameIndexMap.set(id, updatedGames.length);
                  updatedGames.push({
                    id,
                    name,
                    link,
                    price: priceStr,
                    image
                  });
                  updatedCount++;
                }
              }
            }
          }
        } else if (typeof parsed === 'object' && parsed !== null) {
          const keys = Object.keys(parsed);
          for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            const val = parsed[key];
            const index = gameIndexMap.get(key);
            
            let name = `Game ${key}`;
            let link = `https://www.gog.com/en/game/${key}`;
            let image: string | null = null;
            let priceStr: string | null = null;

            if (val && typeof val === 'object') {
              name = val.name || val.title || val.gameName || name;
              link = val.link || val.url || link;
              image = val.image || val.imageUrl || val.cover || null;
              const priceVal = val.price !== undefined ? val.price : val.price_value;
              if (priceVal !== null && priceVal !== undefined) {
                if (typeof priceVal === 'number') {
                  priceStr = `${priceVal.toFixed(2).replace('.', ',')} €`;
                } else {
                  priceStr = String(priceVal);
                }
              }
            } else if (val !== null && val !== undefined) {
              if (typeof val === 'number') {
                priceStr = `${val.toFixed(2).replace('.', ',')} €`;
              } else {
                priceStr = String(val);
              }
            }

            if (priceStr !== null) {
              const numericPrice = getNumericPrice(priceStr);
              batchUpdates.push({ gameId: key, price: numericPrice });
            }

            if (index !== undefined) {
              const existing = updatedGames[index];
              updatedGames[index] = { 
                ...existing, 
                price: priceStr !== null ? priceStr : existing.price,
                name: (val && typeof val === 'object' && (val.name || val.title)) ? (val.name || val.title) : existing.name,
                link: (val && typeof val === 'object' && (val.link || val.url)) ? (val.link || val.url) : existing.link,
                image: (val && typeof val === 'object' && (val.image || val.imageUrl || val.cover)) ? (val.image || val.imageUrl || val.cover) : existing.image
              };
              updatedCount++;
            } else {
              gameIndexMap.set(key, updatedGames.length);
              updatedGames.push({
                id: key,
                name,
                link,
                price: priceStr,
                image
              });
              updatedCount++;
            }
          }
        }

        // Save batch updates to IndexedDB BEFORE updating React games state so importedGameIds cache is immediately warm
        if (batchUpdates.length > 0) {
          await saveCustomPricePointsBatch(batchUpdates, fileDate);
        }

        if (updatedCount > 0 && onImportGames) {
          onImportGames(updatedGames);
        }

        if (updatedCount > 0) {
          setImportStatus({
            type: 'success',
            message: t.importSuccess.replace('{count}', String(updatedCount)).replace('{date}', fileDate)
          });
        } else {
          setImportStatus({
            type: 'error',
            message: language === 'pt' ? 'Nenhum ID de jogo correspondente encontrado no JSON.' : 'No matching game IDs found in the JSON.'
          });
        }
      } catch (err) {
        setImportStatus({
          type: 'error',
          message: t.importError
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Price parsing helper
  const getNumericPrice = (priceStr: string | null): number => {
    if (!priceStr) return 0;
    const match = priceStr.replace(',', '.').match(/[\d.]+/);
    return match ? parseFloat(match[0]) : 0;
  };

  // Precompute normalized fields once when games/importedGameIds change (eliminates repeated regex & toLowerCase during filter/sort)
  const preparedGames = useMemo(() => {
    return games.map((g) => {
      const lowerName = g.name.toLowerCase();
      const soon = lowerName.includes('soon');
      const demo = lowerName.includes('demo');
      const imported = importedGameIds.has(g.id);
      const free = imported && g.price !== null && getNumericPrice(g.price) === 0 && !soon;
      const numPrice = getNumericPrice(g.price);
      const displayName = soon ? g.name.replace('SOON\n', '').replace('SOON', '') : g.name;
      return { game: g, lowerName, soon, demo, free, imported, numPrice, displayName };
    });
  }, [games, importedGameIds]);

  const collator = useMemo(
    () => new Intl.Collator(language === 'pt' ? 'pt' : 'en', { sensitivity: 'base' }),
    [language]
  );

  // Filter and Sort Pipeline using deferred search for 60fps typing
  const filteredAndSortedGames = useMemo(() => {
    const query = deferredSearch.trim().toLowerCase();

    const filtered = preparedGames.filter((item) => {
      if (query && !item.lowerName.includes(query)) return false;

      if (filterPrice === 'all') return true;
      if (filterPrice === 'free') return item.imported && (item.free || item.demo);
      if (filterPrice === 'under5') return item.imported && item.numPrice > 0 && item.numPrice <= 5;
      if (filterPrice === 'under15') return item.imported && item.numPrice > 5 && item.numPrice <= 15;
      if (filterPrice === 'over15') return item.imported && item.numPrice > 15;
      if (filterPrice === 'soon') return item.soon;
      return true;
    });

    filtered.sort((a, b) => {
      if (sortBy === 'name-asc') return collator.compare(a.game.name, b.game.name);
      if (sortBy === 'name-desc') return collator.compare(b.game.name, a.game.name);
      if (sortBy === 'price-asc') return a.numPrice - b.numPrice;
      if (sortBy === 'price-desc') return b.numPrice - a.numPrice;
      return 0;
    });

    return filtered;
  }, [preparedGames, deferredSearch, filterPrice, sortBy, collator]);

  // Reset to page 1 when filter/search shifts
  React.useEffect(() => {
    setPage(1);
  }, [search, filterPrice, sortBy]);

  // Pagination bounds
  const totalPages = Math.ceil(filteredAndSortedGames.length / itemsPerPage) || 1;
  const goToPage = () => {
    const requestedPage = Number(pageInput);
    const nextPage = pageInput.trim() && Number.isInteger(requestedPage)
      ? Math.min(totalPages, Math.max(1, requestedPage))
      : page;
    setPage(nextPage);
    setPageInput(String(nextPage));
  };
  const paginatedGames = useMemo(() => {
    const start = (page - 1) * itemsPerPage;
    return filteredAndSortedGames.slice(start, start + itemsPerPage);
  }, [filteredAndSortedGames, page]);

  return (
    <div className="space-y-6">
      {/* Filtering Header Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-slate-900/40 p-4 rounded-2xl border border-slate-800/80 backdrop-blur-md">
        {/* Search Input (Takes 4 columns) */}
        <div className="lg:col-span-4 relative">
          <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500 pointer-events-none">
            <Search className="w-5 h-5" />
          </span>
          <input
            type="text"
            placeholder={t.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-11 pr-4 py-2.5 bg-slate-950/60 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/30 transition-all text-sm font-sans"
          />
        </div>

        {/* Price Category Filter Selector (Takes 2 columns) */}
        <div className="lg:col-span-2 relative">
          <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500 pointer-events-none">
            <SlidersHorizontal className="w-4 h-4" />
          </span>
          <select
            value={filterPrice}
            onChange={(e) => setFilterPrice(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-950/60 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/30 transition-all text-sm font-sans appearance-none"
          >
            <option value="all">{t.all}</option>
            <option value="free">{t.free}</option>
            <option value="under5">{t.under5}</option>
            <option value="under15">{t.under15}</option>
            <option value="over15">{t.over15}</option>
            <option value="soon">{t.soon}</option>
          </select>
        </div>

        {/* Sorter Selector (Takes 2 columns) */}
        <div className="lg:col-span-2 relative">
          <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500 pointer-events-none">
            <ArrowUpDown className="w-4 h-4" />
          </span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-950/60 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/30 transition-all text-sm font-sans appearance-none"
          >
            <option value="name-asc">{t.nameAsc}</option>
            <option value="name-desc">{t.nameDesc}</option>
            <option value="price-asc">{t.priceAsc}</option>
            <option value="price-desc">{t.priceDesc}</option>
          </select>
        </div>

        {/* Import Prices Button (Takes 2 columns) */}
        <div className="lg:col-span-2">
          <button
            onClick={() => setIsImportOpen(!isImportOpen)}
            className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
              isImportOpen
                ? 'bg-sky-500/10 border-sky-500/30 text-sky-400'
                : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-900 hover:text-white'
            }`}
          >
            <Upload className="w-4 h-4" />
            {t.importBtn}
          </button>
        </div>

        {/* Clear All & Restart Button (Takes 2 columns) */}
        <div className="lg:col-span-2">
          {isConfirmingReset ? (
            <div className="w-full flex items-center justify-between gap-1.5 bg-rose-950/20 border border-rose-500/30 rounded-xl p-1 px-2.5 h-[42px]">
              <span className="text-[10px] text-rose-400 font-bold tracking-tight shrink-0">
                {language === 'pt' ? 'Limpar?' : 'Clear?'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    if (onResetAll) onResetAll();
                    setIsConfirmingReset(false);
                  }}
                  className="text-[10px] font-extrabold px-2 py-1 rounded bg-rose-500 text-white hover:bg-rose-600 cursor-pointer"
                >
                  {language === 'pt' ? 'Sim' : 'Yes'}
                </button>
                <button
                  onClick={() => setIsConfirmingReset(false)}
                  className="text-[10px] font-extrabold px-2 py-1 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
                >
                  {language === 'pt' ? 'Não' : 'No'}
                </button>
              </div>
            </div>
          ) : (
            <button
              disabled={isGogLoading}
              onClick={() => setIsConfirmingReset(true)}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border bg-slate-950/60 border-rose-950 text-rose-400 hover:bg-rose-950/30 hover:border-rose-500 transition-all cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              {t.clearBtn}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3" aria-live="polite">
        <button onClick={handleGogImport} disabled={isGogLoading}
          className="px-4 py-2.5 rounded-xl bg-sky-500 text-slate-950 font-semibold text-sm disabled:opacity-50 flex items-center gap-2">
          <Download className="w-4 h-4" />
          {isGogLoading ? (language === 'pt' ? 'A recolher preços…' : 'Collecting prices…') : (language === 'pt' ? 'Atualizar da GOG' : 'Update from GOG')}
        </button>
        <span className="text-sm text-slate-400">{gogProgress && isGogLoading
          ? `${gogProgress.collected} / ${gogProgress.total} · ${t.pageLabel} ${gogProgress.page}/${gogProgress.pages}`
          : 'Portugal · EUR'}</span>
        {isGogLoading && <button className="text-sm text-slate-300 underline" onClick={() => gogController.current?.abort()}>
          {language === 'pt' ? 'Cancelar' : 'Cancel'}
        </button>}
      </div>

      {/* Collapsible Importer & Backup Management Panel */}
      <AnimatePresence>
        {isImportOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -10 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -10 }}
            className="overflow-hidden bg-slate-900/80 rounded-2xl border border-slate-800 p-5 space-y-5 backdrop-blur-md shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono font-bold tracking-wide flex items-center gap-1">
                    <Database className="w-3 h-3" />
                    {t.storageBadge}
                  </span>
                </div>
                <h4 className="text-sm font-semibold text-white mt-1.5 flex items-center gap-2">
                  <FileJson className="w-4 h-4 text-sky-400" />
                  {t.importTitle}
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
                  {t.importSub}
                </p>
              </div>
              <button
                onClick={() => setIsImportOpen(false)}
                className="text-slate-500 hover:text-slate-300 transition-colors p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Storage Statistics Bar */}
            {storageStats && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950/70 p-3.5 rounded-xl border border-slate-800/80">
                <div className="flex flex-col">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold font-mono">
                    {t.statsTracked}
                  </span>
                  <span className="text-sm font-mono font-bold text-sky-400 mt-0.5">
                    {storageStats.trackedGamesCount}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold font-mono">
                    {t.statsHistories}
                  </span>
                  <span className="text-sm font-mono font-bold text-emerald-400 mt-0.5">
                    {storageStats.priceHistoriesCount}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold font-mono">
                    {t.statsPoints}
                  </span>
                  <span className="text-sm font-mono font-bold text-amber-400 mt-0.5">
                    {storageStats.totalPricePointsCount}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold font-mono">
                    {t.storageUsed}
                  </span>
                  <span className="text-sm font-mono font-bold text-indigo-300 mt-0.5">
                    {storageStats.storageUsedEstimatedMB ? `${storageStats.storageUsedEstimatedMB} MB` : 'IndexedDB'}
                  </span>
                </div>
              </div>
            )}

            {/* Main Action Grid: Daily Import & Backup Actions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Daily Import Zone */}
              <label className="relative border-2 border-dashed border-slate-800 hover:border-sky-500/40 hover:bg-slate-950/40 transition-all rounded-xl p-5 flex flex-col items-center justify-center text-center cursor-pointer group">
                <input
                  type="file"
                  accept=".json"
                  disabled={isGogLoading}
                  onChange={handleJsonImport}
                  className="hidden"
                />
                <Upload className="w-7 h-7 text-slate-500 group-hover:text-sky-400 transition-colors mb-2 stroke-[1.5]" />
                <p className="text-xs text-slate-200 font-semibold">
                  {t.importPlaceholder}
                </p>
                <p className="text-[10px] text-slate-400 mt-1 max-w-xs leading-tight">
                  {language === 'pt' 
                    ? 'Suporta ficheiros diários (ex: 02-07-2026.json). Deduplicação automática por data.' 
                    : 'Supports daily files (e.g. 02-07-2026.json). Automatic deduplication.'}
                </p>
              </label>

              {/* Backup & Restore Action Card */}
              <div className="flex flex-col justify-between p-4 bg-slate-950/50 rounded-xl border border-slate-800/80 gap-3">
                <div>
                  <h5 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-sky-400" />
                    {language === 'pt' ? 'Cópias de Segurança & Portabilidade' : 'Backups & Portability'}
                  </h5>
                  <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                    {language === 'pt'
                      ? 'Guarde o histórico completo de preços num ficheiro de backup ou transfira os seus dados para outro dispositivo.'
                      : 'Save your full price history in a backup file or transfer your data to another device.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {/* Export Backup Button */}
                  <button
                    onClick={handleExportBackup}
                    className="w-full py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-slate-700"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-400" />
                    {t.backupExportBtn}
                  </button>

                  {/* Restore Backup Button with File Input */}
                  <label className="w-full py-2 px-3 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-slate-700 text-center">
                    <input
                      type="file"
                      accept=".json"
                  disabled={isGogLoading}
                  onChange={handleRestoreBackupFile}
                      className="hidden"
                    />
                    <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
                    {t.backupRestoreBtn}
                  </label>
                </div>
              </div>
            </div>

            {/* Status alerts */}
            {importStatus && (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  importStatus.type === 'success'
                    ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-950/30 border-rose-500/40 text-rose-300'
                }`}
              >
                {importStatus.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span>{importStatus.message}</span>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Results stats */}
      <div className="flex items-center justify-between text-xs px-2 text-slate-400">
        <span>
          <strong className="text-sky-400 font-mono">{filteredAndSortedGames.length}</strong> {t.resultsCount}
        </span>
        <span>
          {t.pageLabel} <strong className="text-slate-200 font-mono">{page}</strong> / {totalPages}
        </span>
      </div>

      {/* Main Grid Container (instant rendering without exit-wait animation lag) */}
      {games.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 bg-slate-900/20 rounded-2xl border border-slate-800/80 text-center max-w-2xl mx-auto my-8">
          <Gamepad2 className="w-12 h-12 text-slate-700 mb-4 stroke-[1.5]" />
          <h3 className="text-base font-semibold text-slate-200 mb-2">{t.emptyCatalog}</h3>
          <p className="text-sm text-slate-400 max-w-md leading-relaxed">{t.emptyCatalogSub}</p>
        </div>
      ) : paginatedGames.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 bg-slate-900/20 rounded-2xl border border-slate-800/80 text-center">
          <AlertCircle className="w-10 h-10 text-slate-600 mb-3" />
          <p className="text-slate-400 text-sm">{t.emptyResults}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {paginatedGames.map((item) => {
            const { game, soon, demo, free, imported, displayName } = item;
            const inWishlist = wishlistSet.has(game.id);
            const acquired = acquiredIds.includes(game.id);

            return (
              <div
                key={game.id}
                className="group relative bg-slate-900 border border-slate-800/80 hover:border-sky-500/30 rounded-2xl overflow-hidden shadow-lg hover:shadow-sky-500/5 hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between"
              >
                {/* Highlight Glow Hover */}
                <div className="absolute inset-0 bg-gradient-to-b from-sky-500/0 to-sky-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none" />

                {/* Image container with badges overlaid absolutely */}
                <div className="h-40 w-full overflow-hidden relative bg-slate-950 border-b border-slate-800/60 shrink-0">
                  {game.image ? (
                    <img 
                      src={game.image} 
                      alt={displayName} 
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-700 bg-gradient-to-b from-slate-900 to-slate-950 relative">
                      <Gamepad2 className="w-12 h-12 stroke-[1] text-slate-800 group-hover:scale-110 transition-transform duration-200" />
                      <span className="text-[10px] text-slate-600 font-mono tracking-wider mt-2 uppercase">NO COVER</span>
                    </div>
                  )}

                  {/* Pricing badge Overlay */}
                  <div className="absolute top-3 left-3 z-10 right-14">
                    <LowestPriceBadge gameId={game.id} language={language} />
                  </div>

                  {/* Wishlist toggle Overlay */}
                  <div className="absolute top-3 right-3 z-10">
                    <button
                      onClick={() => onToggleWishlist(game.id)}
                      disabled={acquired}
                      title={acquired ? (language === 'pt' ? 'Jogo adquirido' : 'Game owned') : inWishlist ? t.wishlistTooltipRemove : t.wishlistTooltipAdd}
                      className={`p-2 rounded-xl border shadow-md transition-colors duration-150 cursor-pointer ${
                        inWishlist
                          ? 'bg-rose-500/90 border-rose-500/30 text-rose-100 hover:bg-rose-500'
                          : 'bg-slate-900/90 border-slate-700/50 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${inWishlist ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>

                <div className="px-4 pt-3">
                    <span title={language === 'pt' ? 'Preço atual' : 'Current price'} className={`text-xl font-bold font-mono tracking-wide px-3 py-1.5 rounded-full shadow-md ${
                      soon 
                        ? 'bg-amber-950/95 text-amber-400 border border-amber-800/30'
                        : demo
                        ? 'bg-sky-950/95 text-sky-400 border border-sky-800/30'
                        : !imported
                        ? 'bg-slate-900/90 text-slate-500 border border-slate-800/50'
                        : free
                        ? 'bg-emerald-950/95 text-emerald-400 border border-emerald-800/30'
                        : 'bg-slate-900/95 text-slate-200 border border-slate-700/50'
                    }`}>
                      {soon 
                        ? t.soonBadge 
                        : demo 
                        ? t.demoBadge 
                        : !imported
                        ? t.noPriceBadge
                        : free 
                        ? t.freeBadge 
                        : game.price}
                    </span>
                  </div>

                {/* Body Content */}
                <div className="p-4 flex-1 flex flex-col justify-between">
                  {/* Game Name */}
                  <h3 className="text-sm font-semibold text-slate-100 group-hover:text-sky-400 transition-colors duration-150 line-clamp-2 leading-snug">
                    {displayName}
                  </h3>
                </div>

                <div className="px-4 pb-3">
                  <button disabled={acquired} onClick={() => onMarkAcquired?.(game.id)}
                    className="w-full rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-70">
                    {acquired ? (language === 'pt' ? '✓ Adquirido' : '✓ Owned') : (language === 'pt' ? 'Marcar como adquirido' : 'Mark as owned')}
                  </button>
                </div>

                {/* Action Footer */}
                <div className="px-4 pb-4 pt-2 bg-slate-950/30 border-t border-slate-850/50 flex items-center justify-between gap-3 mt-auto">
                  {/* Store Anchor */}
                  <a
                    href={game.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-500 hover:text-slate-300 p-1.5 rounded-lg hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>

                  {/* Show Sheet Button */}
                  <button
                    onClick={() => onOpenDetails(game)}
                    className="text-xs font-semibold py-1.5 px-3 bg-slate-800/60 hover:bg-sky-500 hover:text-slate-950 text-slate-300 rounded-lg transition-colors duration-150 cursor-pointer"
                  >
                    {t.viewDetails}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-6 border-t border-slate-800/20">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="text-xs font-semibold py-2 px-4 rounded-xl border border-slate-800 bg-slate-900/40 text-slate-300 hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-slate-900/40 cursor-pointer transition-all duration-150"
          >
            {t.prev}
          </button>
          <div className="flex items-center gap-2 text-sm font-mono font-medium text-slate-400">
            <input
              type="text"
              inputMode="numeric"
              aria-label={language === 'pt' ? 'Página atual' : 'Current page'}
              title={language === 'pt' ? `Escolha uma página de 1 a ${totalPages} e prima Enter` : `Choose a page from 1 to ${totalPages} and press Enter`}
              value={pageInput}
              onChange={event => setPageInput(event.target.value)}
              onFocus={event => event.target.select()}
              onBlur={goToPage}
              onKeyDown={event => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  goToPage();
                } else if (event.key === 'Escape') {
                  setPageInput(String(page));
                }
              }}
              className="w-16 px-2 py-2 text-center rounded-lg border border-slate-700 bg-slate-950 text-slate-100 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
            />
            <span>/ {totalPages}</span>
          </div>
          <button
            onClick={() => setPage(Math.min(totalPages, page + 1))}
            disabled={page === totalPages}
            className="text-xs font-semibold py-2 px-4 rounded-xl border border-slate-800 bg-slate-900/40 text-slate-300 hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-slate-900/40 cursor-pointer transition-all duration-150"
          >
            {t.next}
          </button>
        </div>
      )}
    </div>
  );
};
