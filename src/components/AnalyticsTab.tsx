/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useDeferredValue } from 'react';
import { Search, Plus, Trash2, TrendingUp, Info } from 'lucide-react';
import { Game } from '../data/gamesData';
import { PriceChart } from './PriceChart';
import { getCustomPriceHistory } from '../lib/supabaseSim';

interface AnalyticsTabProps {
  games: Game[];
  language: 'pt' | 'en';
}

const LINE_COLORS = ['#38bdf8', '#f43f5e', '#10b981', '#eab308', '#a855f7'];

export const AnalyticsTab: React.FC<AnalyticsTabProps> = ({ games, language }) => {
  const [selectedGames, setSelectedGames] = useState<Game[]>(() => {
    const importedGames = games.filter((g) => g.price !== null);
    return importedGames.slice(0, 2);
  });
  const [search, setSearch] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const t = {
    pt: {
      title: 'Gráfico Comparativo de Preços',
      subtitle: 'Selecione e compare o histórico de preços de vários jogos em tempo real.',
      searchPlaceholder: 'Pesquisar jogo para adicionar...',
      addBtn: 'Adicionar',
      compareLimit: 'Você pode comparar até 5 jogos simultaneamente.',
      noGames: 'Selecione pelo menos um jogo para gerar o gráfico comparativo.',
      cardHeading: 'Jogos em Comparação',
      removeTooltip: 'Remover da comparação',
      helperText: 'Passe o mouse sobre os pontos do gráfico para ver detalhes e datas.',
      emptyCatalogTitle: 'Nenhum dado para analisar',
      emptyCatalogSub: 'Por favor, aceda ao separador "Explorar Jogos" e importe um ficheiro JSON diário para começar a monitorizar o histórico e comparar preços.'
    },
    en: {
      title: 'Comparative Price Analytics',
      subtitle: 'Select and compare the price history of multiple games side-by-side.',
      searchPlaceholder: 'Search game to add...',
      addBtn: 'Add',
      compareLimit: 'You can compare up to 5 games simultaneously.',
      noGames: 'Select at least one game to generate the comparison chart.',
      cardHeading: 'Comparing Games',
      removeTooltip: 'Remove from comparison',
      helperText: 'Hover over the chart points to inspect dates and pricing values.',
      emptyCatalogTitle: 'No data to analyze',
      emptyCatalogSub: 'Please go to the "Explore Catalog" tab and import a daily JSON file to start tracking history and comparing prices.'
    }
  }[language];

  const deferredSearch = useDeferredValue(search);

  // Search filtered results for the picker dropdown (early break after 5 matches)
  const filteredSearchGames = useMemo(() => {
    const query = deferredSearch.trim().toLowerCase();
    if (!query) return [];
    const selectedSet = new Set(selectedGames.map((sg) => sg.id));
    const matches: Game[] = [];
    for (let i = 0; i < games.length; i++) {
      const g = games[i];
      if (!selectedSet.has(g.id) && g.name.toLowerCase().includes(query)) {
        matches.push(g);
        if (matches.length >= 5) break;
      }
    }
    return matches;
  }, [games, deferredSearch, selectedGames]);

  const handleAddGame = (game: Game) => {
    if (selectedGames.length >= 5) return;
    setSelectedGames([...selectedGames, game]);
    setSearch('');
    setDropdownOpen(false);
  };

  const handleRemoveGame = (id: string) => {
    setSelectedGames(selectedGames.filter((g) => g.id !== id));
  };

  // Compile formatted histories for chart component (memoized so search typing doesn't re-render chart)
  const chartHistories = useMemo(() => {
    return selectedGames.map((game, index) => ({
      gameName: game.name,
      points: getCustomPriceHistory(game.id, game.price),
      color: LINE_COLORS[index % LINE_COLORS.length]
    }));
  }, [selectedGames]);

  if (games.length === 0) {
    return (
      <div className="space-y-6">
        {/* Title */}
        <div className="border-b border-slate-800/60 pb-5">
          <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-sky-400" />
            {t.title}
          </h2>
          <p className="text-xs text-slate-400 mt-1">{t.subtitle}</p>
        </div>

        <div className="flex flex-col items-center justify-center p-16 bg-slate-900/10 rounded-2xl border border-slate-800/60 text-center max-w-2xl mx-auto my-12">
          <TrendingUp className="w-12 h-12 text-slate-700 mb-4 stroke-[1.5]" />
          <h3 className="text-base font-semibold text-slate-200 mb-2">{t.emptyCatalogTitle}</h3>
          <p className="text-sm text-slate-400 leading-relaxed">{t.emptyCatalogSub}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="border-b border-slate-800/60 pb-5">
        <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-sky-400" />
          {t.title}
        </h2>
        <p className="text-xs text-slate-400 mt-1">{t.subtitle}</p>
      </div>

      {/* Selector Dashboard Row */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        {/* Selection panel (takes 4 columns) */}
        <div className="md:col-span-4 space-y-4">
          <div className="bg-slate-900/40 p-4 rounded-xl border border-slate-800/80 backdrop-blur-sm relative">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              {t.cardHeading}
            </h3>

            {/* Selector box */}
            <div className="relative">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500 pointer-events-none" />
                <input
                  type="text"
                  placeholder={t.searchPlaceholder}
                  value={search}
                  onFocus={() => setDropdownOpen(true)}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setDropdownOpen(true);
                  }}
                  disabled={selectedGames.length >= 5}
                  className="w-full pl-9 pr-4 py-2 bg-slate-950/80 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-sky-500 transition-all disabled:opacity-50"
                />
              </div>

              {/* Dropdown list */}
              {dropdownOpen && search && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setDropdownOpen(false)} />
                  <div className="absolute left-0 right-0 mt-2 bg-slate-950 border border-slate-800 rounded-lg shadow-2xl z-20 max-h-48 overflow-y-auto divide-y divide-slate-900">
                    {filteredSearchGames.map((g) => (
                      <button
                        key={g.id}
                        onClick={() => handleAddGame(g)}
                        className="w-full text-left px-3 py-2 text-xs text-slate-300 hover:text-white hover:bg-slate-900 flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span className="truncate pr-4">{g.name}</span>
                        <Plus className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {selectedGames.length >= 5 && (
              <p className="text-[10px] text-amber-500 flex items-center gap-1 mt-2.5">
                <Info className="w-3.5 h-3.5" />
                {t.compareLimit}
              </p>
            )}

            {/* Selected item lines */}
            <div className="mt-4 space-y-2">
              {selectedGames.map((game, index) => (
                <div
                  key={game.id}
                  className="flex items-center justify-between p-2 rounded-lg bg-slate-950/50 border border-slate-850/80 text-xs gap-3"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: LINE_COLORS[index % LINE_COLORS.length] }}
                    />
                    <span className="text-slate-200 font-medium truncate leading-tight">
                      {game.name}
                    </span>
                  </div>
                  <button
                    onClick={() => handleRemoveGame(game.id)}
                    title={t.removeTooltip}
                    className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chart output (takes 8 columns) */}
        <div className="md:col-span-8 space-y-3">
          {selectedGames.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-16 bg-slate-900/10 rounded-2xl border border-slate-800/60 text-center text-slate-500">
              <TrendingUp className="w-10 h-10 text-slate-700 mb-3" />
              <p className="text-sm">{t.noGames}</p>
            </div>
          ) : (
            <>
              <PriceChart histories={chartHistories} height={320} language={language} />
              
              {/* Guidance advice info box */}
              <div className="flex items-center gap-2 text-xs text-slate-500 px-1.5">
                <Info className="w-4 h-4 shrink-0 text-slate-600" />
                <span>{t.helperText}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
