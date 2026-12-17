/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Heart, Trash2, ExternalLink, Calculator, AlertCircle, Sparkles, LogIn, Gamepad2 } from 'lucide-react';
import { Game } from '../data/gamesData';
import { LowestPriceBadge } from './LowestPriceBadge';
import { PriceAlertControl } from './PriceAlertControl';

interface WishlistTabProps {
  mode?: 'wishlist' | 'acquired';
  onMarkAcquired: (gameId: string) => void;
  onUndoAcquired: (gameId: string) => void;
  currentUserId: string | null;
  wishlistIds: string[];
  games: Game[];
  onToggleWishlist: (gameId: string) => void;
  onOpenDetails: (game: Game) => void;
  onOpenAuth: () => void;
  language: 'pt' | 'en';
}

export const WishlistTab: React.FC<WishlistTabProps> = ({
  mode = 'wishlist',
  onMarkAcquired,
  onUndoAcquired,
  currentUserId,
  wishlistIds,
  games,
  onToggleWishlist,
  onOpenDetails,
  onOpenAuth,
  language
}) => {
  const t = {
    pt: {
      title: 'Minha Lista de Desejos',
      subtitle: 'Acompanhe e salve seus jogos favoritos para adquirir posteriormente.',
      notLogged: 'Autenticação Necessária',
      notLoggedDesc: 'Para salvar sua lista de desejos e acompanhar os preços, faça o login de forma segura.',
      loginBtn: 'Conectar Conta',
      empty: 'Sua lista de desejos está vazia!',
      emptyDesc: 'Explore a aba de jogos e clique no ícone de coração para começar a economizar!',
      totalGames: 'Jogos na Lista',
      totalValue: 'Valor Total',
      avgPrice: 'Preço Médio',
      buyBtn: 'Ver Detalhes',
      removeBtn: 'Remover',
      savingsPromo: 'Você está economizando cerca de 25% em relação ao pico histórico!',
      currency: '€'
    },
    en: {
      title: 'My Custom Wishlist',
      subtitle: 'Track and manage your favorite games to buy later with ease.',
      notLogged: 'Authentication Required',
      notLoggedDesc: 'To save your customized wishlist and monitor prices, sign in securely.',
      loginBtn: 'Sign In / Register',
      empty: 'Your wishlist is currently empty!',
      emptyDesc: 'Explore the catalog and click the heart icon to start saving!',
      totalGames: 'Games Saved',
      totalValue: 'Total Value',
      avgPrice: 'Avg Price',
      buyBtn: 'Details',
      removeBtn: 'Remove',
      savingsPromo: 'You are saving about 25% compared to historical peaks!',
      currency: '€'
    }
  }[language];
  const isAcquired = mode === 'acquired';
  if (isAcquired) {
    Object.assign(t, language === 'pt' ? {
      title: 'Jogos Adquiridos', subtitle: 'A sua coleção de jogos adquiridos, guardada neste navegador.',
      empty: 'Ainda não marcou jogos como adquiridos.', emptyDesc: 'Use “Marcar como adquirido” nos cards do catálogo ou da Lista de Desejos.',
      totalGames: 'Jogos Adquiridos', totalValue: 'Valor Atual da Coleção', avgPrice: 'Preço Atual Médio',
      notLoggedDesc: 'Entre na sua conta para consultar os jogos adquiridos.',
    } : {
      title: 'Owned Games', subtitle: 'Your owned game collection, saved in this browser.',
      empty: 'No games marked as owned yet.', emptyDesc: 'Use “Mark as owned” on catalog or wishlist cards.',
      totalGames: 'Owned Games', totalValue: 'Current Collection Value', avgPrice: 'Average Current Price',
      notLoggedDesc: 'Sign in to view your owned games.',
    });
  }

  // Price helper
  const getNumericPrice = (priceStr: string | null): number => {
    if (!priceStr) return 0;
    const match = priceStr.replace(',', '.').match(/[\d.]+/);
    return match ? parseFloat(match[0]) : 0;
  };

  // Filter list of games that are currently in the user's wishlist using O(1) Set lookup
  const wishlistedGames = useMemo(() => {
    const wishlistSet = new Set(wishlistIds);
    return games.filter((g) => wishlistSet.has(g.id));
  }, [games, wishlistIds]);

  // Wishlist metrics
  const stats = useMemo(() => {
    if (wishlistedGames.length === 0) return { total: 0, average: 0 };
    const total = wishlistedGames.reduce((acc, g) => acc + getNumericPrice(g.price), 0);
    const average = total / wishlistedGames.length;
    return { total, average };
  }, [wishlistedGames]);

  if (!currentUserId) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-slate-900/40 rounded-3xl border border-slate-800 text-center max-w-lg mx-auto mt-10 shadow-xl relative overflow-hidden">
        {/* Lights */}
        <div className="absolute -top-10 -right-10 w-24 h-24 bg-sky-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-24 h-24 bg-rose-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="w-14 h-14 bg-rose-950/40 border border-rose-800/30 rounded-2xl flex items-center justify-center mb-5 text-rose-400">
          <Heart className="w-6 h-6 animate-pulse" />
        </div>
        <h3 className="font-display font-bold text-lg text-white mb-2">{t.notLogged}</h3>
        <p className="text-xs text-slate-400 max-w-sm mb-6 leading-relaxed">
          {t.notLoggedDesc}
        </p>
        <button
          onClick={onOpenAuth}
          className="py-2.5 px-6 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-2 transition-all duration-200 cursor-pointer hover:shadow-lg hover:shadow-sky-500/10"
        >
          <LogIn className="w-4 h-4" />
          {t.loginBtn}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800/60 pb-5">
        <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
          <Heart className="w-5 h-5 text-rose-500 fill-current" />
          {t.title}
        </h2>
        <p className="text-xs text-slate-400 mt-1">{t.subtitle}</p>
        {!isAcquired && <p className="text-xs text-slate-400 mt-2">{language === 'pt' ? 'Os alertas aparecem nas notificações ao abrir a aplicação ou atualizar os preços. Não são verificados com a aplicação fechada.' : 'Alerts appear in notifications when opening the app or updating prices. They are not checked while the app is closed.'}</p>}
      </div>

      {wishlistedGames.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 bg-slate-900/10 rounded-2xl border border-slate-800/60 text-center max-w-md mx-auto">
          <Heart className="w-10 h-10 text-slate-700 mb-3" />
          <h3 className="font-semibold text-slate-200 text-sm mb-1">{t.empty}</h3>
          <p className="text-xs text-slate-500 leading-relaxed">{t.emptyDesc}</p>
        </div>
      ) : (
        <>
          {/* Wishlist Bento Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-900/40 p-4 rounded-xl border border-slate-800/60 flex items-center gap-4">
              <div className="w-10 h-10 bg-slate-950/80 border border-slate-800 rounded-lg flex items-center justify-center text-rose-400">
                <Heart className="w-5 h-5 fill-current" />
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">{t.totalGames}</div>
                <div className="text-lg font-bold font-mono text-white">{wishlistedGames.length}</div>
              </div>
            </div>

            <div className="bg-slate-900/40 p-4 rounded-xl border border-slate-800/60 flex items-center gap-4">
              <div className="w-10 h-10 bg-slate-950/80 border border-slate-800 rounded-lg flex items-center justify-center text-sky-400">
                <Calculator className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">{t.totalValue}</div>
                <div className="text-lg font-bold font-mono text-white">{stats.total.toFixed(2)} €</div>
              </div>
            </div>

            <div className="bg-slate-900/40 p-4 rounded-xl border border-slate-800/60 flex items-center gap-4">
              <div className="w-10 h-10 bg-slate-950/80 border border-slate-800 rounded-lg flex items-center justify-center text-amber-400">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">{t.avgPrice}</div>
                <div className="text-lg font-bold font-mono text-white">{stats.average.toFixed(2)} €</div>
              </div>
            </div>
          </div>

          {/* Sparkles advice */}
          {!isAcquired && <div className="p-3 bg-sky-950/10 border border-sky-800/20 rounded-xl text-sky-400 text-xs flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{t.savingsPromo}</span>
          </div>}

          {/* Wishlisted games grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <AnimatePresence>
              {wishlistedGames.map((game) => (
                <motion.div
                  key={game.id}
                  layoutId={`wishlist-card-${game.id}`}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  {/* Card Cover Image */}
                  <div className="h-32 w-full overflow-hidden relative bg-slate-950 border-b border-slate-800/60 shrink-0">
                    {game.image ? (
                      <img 
                        src={game.image} 
                        alt={game.name} 
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-700 bg-gradient-to-b from-slate-900 to-slate-950 relative">
                        <Gamepad2 className="w-10 h-10 stroke-[1] text-slate-800" />
                        <span className="text-[9px] text-slate-600 font-mono tracking-wider mt-1 uppercase">NO COVER</span>
                      </div>
                    )}

                    {/* Price Tag Overlaid */}
                    <div className="absolute top-2 left-2 z-10 right-14">
                    <LowestPriceBadge gameId={game.id} language={language} />
                  </div>

                    {/* External Link Overlaid */}
                    <div className="absolute top-2 right-2 z-10">
                      <a
                        href={game.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-400 hover:text-slate-200 p-1.5 rounded-lg bg-slate-900/85 border border-slate-750/50 backdrop-blur-sm transition-colors cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>

                  <div className="px-4 pt-3">
                      <span title={language === 'pt' ? 'Preço atual' : 'Current price'} className="text-xl font-bold font-mono px-3 py-1.5 rounded bg-slate-900/85 text-emerald-400 border border-slate-750/50 backdrop-blur-sm">
                        {game.price ?? (language === 'pt' ? 'Sem preço' : 'No price')}
                      </span>
                    </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <h3 className="text-xs font-semibold text-slate-200 leading-snug line-clamp-2">
                      {game.name}
                    </h3>

                    <button onClick={() => isAcquired ? onUndoAcquired(game.id) : onMarkAcquired(game.id)}
                      className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300 hover:bg-emerald-500/20">
                      {isAcquired ? (language === 'pt' ? 'Desfazer adquirido' : 'Undo owned') : (language === 'pt' ? 'Marcar como adquirido' : 'Mark as owned')}
                    </button>
                    {!isAcquired && <PriceAlertControl userId={currentUserId} gameId={game.id} language={language} />}
                    <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-800/60">
                      <button
                        onClick={() => onOpenDetails(game)}
                        className="flex-1 py-1.5 px-3 bg-slate-800 text-slate-200 rounded-lg hover:bg-sky-500 hover:text-slate-950 transition-all text-xs font-semibold cursor-pointer"
                      >
                        {t.buyBtn}
                      </button>
                      <button
                        onClick={() => isAcquired ? onUndoAcquired(game.id) : onToggleWishlist(game.id)}
                        className="py-1.5 px-2.5 bg-slate-950 hover:bg-rose-500/10 text-slate-500 hover:text-rose-400 border border-slate-850 rounded-lg transition-all cursor-pointer"
                        title={t.removeBtn}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </>
      )}
    </div>
  );
};
