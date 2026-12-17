/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import { 
  Gamepad2, Heart, BarChart3, LogIn, LogOut, Languages, 
  User, Sparkles, TrendingUp, Compass, Award 
} from 'lucide-react';

import { GAMES_DATA, Game } from './data/gamesData';
import { supabase } from './lib/supabaseSim';
import { withCurrentPrices } from './lib/currentPrice';
import { readAcquiredGames, setGameAcquired } from './lib/acquiredGames';
import { checkPriceAlerts, PRICE_ALERTS_EVENT } from './lib/priceAlerts';
import { 
  initIndexedDBStorage, 
  clearAllIndexedDBData,
  saveTrackedGamesToIndexedDB,
  getMemoryCustomPrices,
  getMemoryTrackedGames
} from './lib/indexedDbStorage';

import { ExploreTab } from './components/ExploreTab';
import { WishlistTab } from './components/WishlistTab';
import { AnalyticsTab } from './components/AnalyticsTab';
import { AuthModal } from './components/AuthModal';
import { GameDetailsModal } from './components/GameDetailsModal';
import { NotificationCenter } from './components/NotificationCenter';
import { SteamTab } from './components/SteamTab';
import { isSteamGame } from './lib/steamCatalog';

const mergeGamesWithCustomPrices = (
  baseGames: Game[],
  customPrices: Record<string, any[]>
): Game[] => {
  return withCurrentPrices(baseGames, customPrices);
};

export default function App() {
  const [platform, setPlatform] = useState<'gog' | 'steam'>(() => window.location.hash === '#steam' ? 'steam' : 'gog');
  useEffect(() => {
    const changePlatform = () => { setPlatform(window.location.hash === '#steam' ? 'steam' : 'gog'); setActiveTab('explore'); };
    window.addEventListener('hashchange', changePlatform);
    return () => window.removeEventListener('hashchange', changePlatform);
  }, []);
  const [activeTab, setActiveTab] = useState<'explore' | 'wishlist' | 'acquired' | 'analytics'>('explore');
  const [acquiredIds, setAcquiredIds] = useState<string[]>([]);
  const [session, setSession] = useState<any>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [language, setLanguage] = useState<'pt' | 'en'>('pt');
  const [collectionError, setCollectionError] = useState('');

  useEffect(() => {
    const refresh = () => setAcquiredIds(readAcquiredGames().filter(item => item.userId === session?.user?.id).map(item => item.gameId));
    refresh();
    window.addEventListener('gptracker_acquired_changed', refresh);
    window.addEventListener('supabase_realtime_sync', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('gptracker_acquired_changed', refresh);
      window.removeEventListener('supabase_realtime_sync', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [session?.user?.id]);

  const handleAcquired = (gameId: string, acquired: boolean) => {
    if (!session?.user) { setIsAuthOpen(true); return; }
    try {
      setGameAcquired(session.user.id, gameId, acquired);
      setCollectionError('');
    } catch {
      setCollectionError(language === 'pt' ? 'Não foi possível guardar a lista de adquiridos. Tente novamente.' : 'Could not save your owned games. Please try again.');
    }
  };
  
  // Dynamic persistent games state backed by IndexedDB + in-memory cache
  const [games, setGames] = useState<Game[]>([]);
  const platformGames = games.filter(game => isSteamGame(game) === (platform === 'steam'));
  const [alertError, setAlertError] = useState('');

  useEffect(() => {
    const check = () => {
      if (!session?.user?.id) return;
      try {
        checkPriceAlerts(session.user.id, withCurrentPrices(games, getMemoryCustomPrices()),
          new Set(wishlistIds.filter(id => !acquiredIds.includes(id))), language);
        setAlertError('');
      } catch {
        setAlertError(language === 'pt' ? 'Não foi possível verificar os alertas de preço.' : 'Could not check price alerts.');
      }
    };
    const onPriceChange = (event: Event) => {
      if ((event as CustomEvent).detail?.table === 'price_history') check();
    };
    check();
    window.addEventListener(PRICE_ALERTS_EVENT, check);
    window.addEventListener('gptracker_db_synced', check);
    window.addEventListener('supabase_realtime_sync', onPriceChange);
    window.addEventListener('storage', check);
    return () => {
      window.removeEventListener(PRICE_ALERTS_EVENT, check);
      window.removeEventListener('gptracker_db_synced', check);
      window.removeEventListener('supabase_realtime_sync', onPriceChange);
      window.removeEventListener('storage', check);
    };
  }, [games, session?.user?.id, wishlistIds, acquiredIds, language]);

  const handleUpdateGame = useCallback((updatedGame: Game) => {
    setGames(prev => {
      const next = withCurrentPrices(prev.map(g => g.id === updatedGame.id ? updatedGame : g), getMemoryCustomPrices());
      saveTrackedGamesToIndexedDB(next);
      return next;
    });
  }, []);

  const handleResetAll = useCallback(async () => {
    await clearAllIndexedDBData();
    setWishlistIds([]);
    setGames([]);
    
    if (session?.user) {
      supabase.from('notifications').insert({
        userId: session.user.id,
        title: language === 'pt' ? 'Sistema Reiniciado!' : 'System Reset!',
        message: language === 'pt' 
          ? 'Todos os dados importados e históricos de preços foram limpos.' 
          : 'All imported data and price histories have been cleared successfully.',
        type: 'system'
      });
    }
  }, [session, language]);

  const handleImportGames = useCallback(async (updatedGames: Game[]) => {
    const merged = new Map(getMemoryTrackedGames().map(game => [game.id, game]));
    for (const game of updatedGames) merged.set(game.id, game);
    const currentGames = withCurrentPrices([...merged.values()], getMemoryCustomPrices());
    await saveTrackedGamesToIndexedDB(currentGames);
    setGames(currentGames);
    if (session?.user) {
      supabase.from('notifications').insert({
        userId: session.user.id,
        title: language === 'pt' ? 'Preços Atualizados!' : 'Prices Updated!',
        message: language === 'pt' 
          ? 'Novos preços foram importados com sucesso para o histórico.' 
          : 'New prices were successfully imported into the history.',
        type: 'wishlist'
      });
    }
  }, [session, language]);
  
  // Dialog controls
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);

  // Internationalization translation mapping
  const t = {
    pt: {
      brand: 'Game Price Tracker',
      exploreTab: 'Explorar Jogos',
      wishlistTab: 'Lista de Desejos',
      analyticsTab: 'Comparativo',
      loginBtn: 'Acessar Conta',
      logoutBtn: 'Sair',
      welcome: 'Olá',
      heroTitle: 'Acompanhe e Compare Preços de Jogos',
      heroSub: 'Monitore históricos, crie alertas de descontos e organize sua lista de desejos de forma dinâmica e eficiente.',
      notifAdded: 'Jogo adicionado à sua lista de desejos!',
      notifRemoved: 'Jogo removido da sua lista de desejos!'
    },
    en: {
      brand: 'Game Price Tracker',
      exploreTab: 'Explore Catalog',
      wishlistTab: 'My Wishlist',
      analyticsTab: 'Analytics',
      loginBtn: 'Sign In',
      logoutBtn: 'Sign Out',
      welcome: 'Hello',
      heroTitle: 'Track & Compare Game Prices',
      heroSub: 'Monitor historical trends, receive real-time discount alerts, and manage your wishlist with custom cards.',
      notifAdded: 'Game successfully added to your wishlist!',
      notifRemoved: 'Game removed from your wishlist!'
    }
  }[language];

  // Load user session
  const checkSession = async () => {
    const { data } = await supabase.auth.getSession();
    setSession(data);
  };

  // Load wishlist items
  const fetchWishlist = async () => {
    if (!session?.user) {
      setWishlistIds([]);
      return;
    }
    const { data } = await supabase
      .from('wishlist')
      .select('*')
      .eq('userId', session.user.id);
    if (data) {
      setWishlistIds(data.map((item: any) => item.gameId));
    }
  };

  useEffect(() => {
    checkSession();
    initIndexedDBStorage().then(({ customPrices, trackedGames }) => {
      const updated = mergeGamesWithCustomPrices(trackedGames, customPrices);
      if (updated.length > 0) {
        setGames(updated);
      }
    });

    const authListener = supabase.auth.onAuthStateChange((event, currentSession) => {
      setSession(currentSession);
    });

    return () => {
      authListener.data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    fetchWishlist();
  }, [session]);

  useEffect(() => {
    const handleDbSynced = () => {
      const trackedGames = getMemoryTrackedGames();
      const customPrices = getMemoryCustomPrices();
      const updated = mergeGamesWithCustomPrices(trackedGames, customPrices);
      if (updated.length > 0) {
        setGames(updated);
      }
      fetchWishlist();
    };

    window.addEventListener('gptracker_db_synced', handleDbSynced);

    const handleRealtimeSync = (e: any) => {
      if (e.detail?.payload?.backupRestored || e.detail?.payload?.cleared) {
        handleDbSynced();
      } else if (e.detail?.table === 'wishlist' || e.detail?.table === 'all') {
        fetchWishlist();
      }
    };
    window.addEventListener('supabase_realtime_sync', handleRealtimeSync);

    return () => {
      window.removeEventListener('gptracker_db_synced', handleDbSynced);
      window.removeEventListener('supabase_realtime_sync', handleRealtimeSync);
    };
  }, [session]);

  // Handle wishlist toggle (includes triggering real-time notification alerts!)
  const handleToggleWishlist = async (gameId: string) => {
    if (!session?.user) {
      setIsAuthOpen(true);
      return;
    }

    const isFav = wishlistIds.includes(gameId);
    const targetGame = games.find(g => g.id === gameId);

    if (isFav) {
      // Remove
      await supabase
        .from('wishlist')
        .delete()
        .eq('gameId', gameId);
      setWishlistIds(wishlistIds.filter(id => id !== gameId));

      // Append real-time alert log
      await supabase.from('notifications').insert({
        userId: session.user.id,
        title: language === 'pt' ? 'Lista Atualizada' : 'Wishlist Updated',
        message: `${targetGame?.name || 'Jogo'} ${language === 'pt' ? 'foi removido da sua lista de desejos.' : 'was removed from your wishlist.'}`,
        type: 'wishlist'
      });
    } else {
      // Insert
      await supabase
        .from('wishlist')
        .insert({ userId: session.user.id, gameId });
      setWishlistIds([...wishlistIds, gameId]);

      // Append real-time alert log
      await supabase.from('notifications').insert({
        userId: session.user.id,
        title: language === 'pt' ? 'Adicionado à Lista!' : 'Added to Wishlist!',
        message: `${targetGame?.name || 'Jogo'} ${language === 'pt' ? 'foi adicionado à sua lista de desejos com sucesso.' : 'was successfully added to your wishlist.'}`,
        type: 'wishlist'
      });
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-100 flex flex-col relative overflow-x-hidden pb-12">
      {/* Lightweight CSS Radial Gradient Ambient Spheres (no GPU blur-[120px] lag) */}
      <div
        className="absolute top-[-15%] left-[-15%] w-[55vw] h-[55vw] pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(14,165,233,0.08) 0%, transparent 65%)' }}
      />
      <div
        className="absolute bottom-[-15%] right-[-15%] w-[45vw] h-[45vw] pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(59,130,246,0.07) 0%, transparent 65%)' }}
      />

      {/* Main Header / Navigation bar */}
      <header className="sticky top-0 z-40 bg-[#0f172a]/80 backdrop-blur-md border-b border-slate-800 px-4 md:px-8 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          
          {/* Logo and Brand */}
          <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => setActiveTab('explore')}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-500 to-sky-400 flex items-center justify-center shadow-lg shadow-sky-500/20">
              <Gamepad2 className="w-5 h-5 text-slate-950 stroke-[2.5]" />
            </div>
            <span className="font-display font-bold text-lg tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent hidden sm:inline">
              {t.brand}<span className="text-sky-500">.</span>
            </span>
          </div>

          {/* Right Header Navigation Panel */}
          <div className="flex items-center gap-3">
            {/* Language Switcher Button */}
            <button
              onClick={() => setLanguage(language === 'pt' ? 'en' : 'pt')}
              title={language === 'pt' ? 'Switch to English' : 'Mudar para Português'}
              className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 text-slate-400 hover:text-white transition-all cursor-pointer"
            >
              <Languages className="w-4.5 h-4.5" />
            </button>

            {/* Real-time Notifications Bell */}
            <NotificationCenter currentUserId={session?.user?.id || null} language={language} />

            {/* Divider */}
            <span className="w-px h-6 bg-slate-800" />

            {/* User Session Profile controls */}
            {session ? (
              <div className="flex items-center gap-3">
                <div className="flex flex-col items-end hidden md:flex">
                  <span className="text-[10px] text-slate-500 font-mono tracking-wider font-semibold uppercase">{t.welcome}</span>
                  <span className="text-xs font-semibold text-slate-300 truncate max-w-[150px]">{session.user.email}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 text-rose-400 hover:text-rose-300 hover:bg-rose-950/20 transition-all cursor-pointer"
                  title={t.logoutBtn}
                >
                  <LogOut className="w-4.5 h-4.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsAuthOpen(true)}
                className="flex items-center gap-2 py-2 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 border border-slate-800 transition-all cursor-pointer shadow-sm shadow-slate-950"
              >
                <LogIn className="w-4 h-4 text-sky-400" />
                {t.loginBtn}
              </button>
            )}
          </div>

        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto w-full px-4 md:px-8 mt-8 flex-1 flex flex-col space-y-8">
        
        {/* Hero Section Banner */}
        <section className="relative overflow-hidden bg-gradient-to-tr from-slate-900/60 to-slate-900/20 border border-slate-800/60 rounded-3xl p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3 max-w-xl text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/20 text-sky-400 text-xs font-semibold tracking-wide uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              v1.2 Release
            </div>
            <h1 className="font-display font-extrabold text-2xl md:text-3xl text-white tracking-tight leading-tight">
              {t.heroTitle}
            </h1>
            <p className="text-xs md:text-sm text-slate-400 leading-relaxed">
              {t.heroSub}
            </p>
          </div>

          {/* Decorative Vector graphics */}
          <div className="relative shrink-0 hidden md:block">
            <div className="w-32 h-32 rounded-3xl bg-slate-950/80 border border-slate-800/60 flex items-center justify-center transform rotate-12 hover:rotate-6 transition-transform duration-300">
              <Gamepad2 className="w-16 h-16 text-sky-500/60 stroke-[1.5]" />
            </div>
          </div>
        </section>

        <nav aria-label={language === 'pt' ? 'Plataforma' : 'Platform'} className="flex gap-3">
          {(['gog', 'steam'] as const).map(store => <a key={store} href={`#${store}`} aria-current={platform === store ? 'page' : undefined}
            className={`rounded-xl border px-6 py-3 font-semibold ${platform === store ? 'border-sky-400 bg-sky-500/15 text-sky-300' : 'border-slate-700 text-slate-400 hover:text-white'}`}>
            {store === 'steam' ? 'Steam' : 'GOG'}
          </a>)}
        </nav>

        {/* Tab Selection Bento Bar */}
        <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 bg-slate-950/40 p-1.5 rounded-2xl border border-slate-900 w-fit">
          {/* Explore Catalog Tab */}
          <button
            onClick={() => setActiveTab('explore')}
            className={`flex items-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold tracking-wide transition-all cursor-pointer ${
              activeTab === 'explore'
                ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/10'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Compass className="w-4 h-4" />
            {t.exploreTab}
          </button>

          {/* Wishlist Tab */}
          <button
            onClick={() => setActiveTab('wishlist')}
            className={`flex items-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold tracking-wide transition-all cursor-pointer ${
              activeTab === 'wishlist'
                ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/10'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Heart className="w-4 h-4" />
            {t.wishlistTab}
          </button>

          {/* Comparison Analytics Tab */}
          <button onClick={() => setActiveTab('acquired')}
            className={`flex items-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold transition-all ${activeTab === 'acquired' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'}`}>
            <Award className="w-4 h-4" />
            {language === 'pt' ? 'Adquiridos' : 'Owned'} ({platformGames.filter(game => acquiredIds.includes(game.id)).length})
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold tracking-wide transition-all cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/10'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            {t.analyticsTab}
          </button>
        </div>

        {/* Tab Views Body */}
        {collectionError && <p role="alert" className="text-sm text-rose-400">{collectionError}</p>}
        {alertError && <p role="alert" className="text-sm text-rose-400">{alertError}</p>}
        <div className="flex-1 min-h-[400px]">
          {activeTab === 'explore' && platform === 'steam' && <SteamTab
            games={platformGames} wishlistIds={wishlistIds} acquiredIds={acquiredIds} language={language}
            onImportGames={handleImportGames} onToggleWishlist={handleToggleWishlist}
            onMarkAcquired={id => handleAcquired(id, true)} onOpenDetails={setSelectedGame}
          />}
          {activeTab === 'explore' && platform === 'gog' && (
            <ExploreTab
              games={platformGames}
              wishlistIds={wishlistIds.filter(id => !acquiredIds.includes(id))}
              acquiredIds={acquiredIds}
              onMarkAcquired={id => handleAcquired(id, true)}
              onToggleWishlist={handleToggleWishlist}
              onOpenDetails={setSelectedGame}
              language={language}
              onImportGames={handleImportGames}
              onResetAll={handleResetAll}
            />
          )}

          {(activeTab === 'wishlist' || activeTab === 'acquired') && (
            <WishlistTab
              mode={activeTab === 'acquired' ? 'acquired' : 'wishlist'}
              onMarkAcquired={id => handleAcquired(id, true)}
              onUndoAcquired={id => handleAcquired(id, false)}
              currentUserId={session?.user?.id || null}
              wishlistIds={activeTab === 'acquired' ? acquiredIds : wishlistIds.filter(id => !acquiredIds.includes(id))}
              games={platformGames}
              onToggleWishlist={handleToggleWishlist}
              onOpenDetails={setSelectedGame}
              onOpenAuth={() => setIsAuthOpen(true)}
              language={language}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsTab
              key={platform}
              games={platformGames}
              language={language}
            />
          )}
        </div>

      </main>

      {/* Global Interactive Modals / Dialogs */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        language={language}
      />

      <GameDetailsModal
        game={selectedGame ? games.find(g => g.id === selectedGame.id) || selectedGame : null}
        currentUserId={session?.user?.id || null}
        isOpen={!!selectedGame}
        onClose={() => setSelectedGame(null)}
        language={language}
        onUpdateGame={handleUpdateGame}
      />
    </div>
  );
}
