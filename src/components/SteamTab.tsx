import { useEffect, useRef, useState } from 'react';
import type { Game } from '../data/gamesData';
import { fetchSteamGame, searchSteam } from '../lib/steamCatalog';
import { getMemoryTrackedGames } from '../lib/indexedDbStorage';
import { saveCustomPricePointsBatch } from '../lib/supabaseSim';
import { parseTargetPrice } from '../lib/priceAlerts';
import { LowestPriceBadge } from './LowestPriceBadge';

interface Props {
  games: Game[];
  wishlistIds: string[];
  acquiredIds: string[];
  language: 'pt' | 'en';
  onImportGames: (games: Game[]) => Promise<void>;
  onToggleWishlist: (id: string) => void;
  onMarkAcquired: (id: string) => void;
  onOpenDetails: (game: Game) => void;
}

export function SteamTab({ games, wishlistIds, acquiredIds, language, onImportGames, onToggleWishlist, onMarkAcquired, onOpenDetails }: Props) {
  const pt = language === 'pt';
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ id: string; name: string }[]>([]);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const run = async (action: (signal: AbortSignal) => Promise<void>) => {
    if (controller.current) return;
    const active = new AbortController();
    controller.current = active;
    setBusy(true); setError(''); setStatus('');
    try { await action(active.signal); }
    catch (err) { if (!active.signal.aborted) setError((pt ? 'Não foi possível concluir. ' : 'Could not complete. ') + (err instanceof Error ? err.message : '')); }
    finally { if (controller.current === active) { controller.current = null; setBusy(false); } }
  };
  const save = async (collected: Game[], signal: AbortSignal) => {
    signal.throwIfAborted();
    const merged = new Map(getMemoryTrackedGames().map(game => [game.id, game]));
    const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon' }).format(new Date());
    const prices: { gameId: string; price: number }[] = [];
    for (const game of collected) {
      merged.set(game.id, game);
      const price = game.price === null ? null : parseTargetPrice(game.price.replace('€', '').trim());
      if (price !== null) prices.push({ gameId: game.id, price });
    }
    await saveCustomPricePointsBatch(prices, date);
    await onImportGames([...merged.values()]);
    setStatus(pt ? `${collected.length} jogos atualizados; ${prices.length} preços registados.` : `${collected.length} games updated; ${prices.length} prices recorded.`);
  };
  const button = 'rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-slate-950 disabled:opacity-40';
  return <section className="space-y-6">
    <div>
      <h2 className="text-xl font-bold">Steam · Portugal · EUR</h2>
      <p className="mt-2 text-sm text-slate-400">{pt ? 'Pesquise e adicione jogos para acompanhar. O histórico começa na primeira recolha. Defina alertas na Lista de Desejos da Steam.' : 'Search and add games to track. History starts at the first collection. Set alerts in your Steam wishlist.'}</p>
    </div>
    <form className="flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); void run(async signal => {
      setResults([]); setSearched(false);
      const found = await searchSteam(query, signal);
      setResults(found); setSearched(true);
    }); }}>
      <label htmlFor="steam-search" className="sr-only">{pt ? 'Nome, link Steam ou App ID' : 'Name, Steam link or App ID'}</label>
      <input id="steam-search" value={query} onChange={event => setQuery(event.target.value)} minLength={2} maxLength={100} required placeholder={pt ? 'Nome, link Steam ou App ID…' : 'Name, Steam link or App ID…'} className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2" />
      <button className={button} disabled={busy || query.trim().length < 2}>{pt ? 'Pesquisar' : 'Search'}</button>
    </form>
    {searched && results.length === 0 && <p>{pt ? 'Nenhum resultado encontrado.' : 'No results found.'}</p>}
    {results.length > 0 && <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800">
      {results.map(result => <li key={result.id} className="flex items-center justify-between gap-3 p-3">
        <span>{result.name}</span>
        <button className={button} disabled={busy || games.some(game => game.id === `steam:${result.id}`)} onClick={() => void run(async signal => save([await fetchSteamGame(result.id, signal)], signal))}>
          {games.some(game => game.id === `steam:${result.id}`) ? (pt ? 'Adicionado' : 'Added') : (pt ? 'Acompanhar' : 'Track')}
        </button>
      </li>)}
    </ul>}
    <div className="flex flex-wrap items-center gap-3">
      <h3 className="font-semibold">{pt ? 'Jogos acompanhados' : 'Tracked games'} ({games.length})</h3>
      <button className={button} disabled={busy || !games.length} onClick={() => void run(async signal => {
        const collected: Game[] = [];
        for (const game of games) {
          setStatus(`${pt ? 'A atualizar' : 'Updating'} ${collected.length + 1}/${games.length}…`);
          collected.push(await fetchSteamGame(game.id.slice(6), signal));
          if (collected.length < games.length) await new Promise(resolve => setTimeout(resolve, 350));
          signal.throwIfAborted();
        }
        await save(collected, signal);
      })}>{pt ? 'Atualizar preços Steam' : 'Update Steam prices'}</button>
      {busy && <button className="px-3 py-2 text-sm text-rose-300" onClick={() => {
        controller.current?.abort();
        setStatus(pt ? 'Consulta cancelada.' : 'Request cancelled.');
      }}>{pt ? 'Cancelar' : 'Cancel'}</button>}
    </div>
    <p role="status" className="text-sm text-sky-300">{status || (busy ? (pt ? 'A consultar a Steam…' : 'Checking Steam…') : '')}</p>
    {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
    {!games.length && <p className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">{pt ? 'Comece por pesquisar um jogo e selecionar Acompanhar.' : 'Search for a game and select Track to start.'}</p>}
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {games.map(game => <article key={game.id} className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
        {game.image && <img src={game.image} alt="" loading="lazy" className="aspect-[460/215] w-full object-cover" />}
        <div className="flex flex-1 flex-col gap-3 p-4">
          <h3 className="min-h-[3rem] font-semibold">{game.name}</h3>
          <p className="text-xl font-bold text-emerald-400">{game.price ?? (pt ? 'Preço indisponível' : 'Price unavailable')}</p>
          <LowestPriceBadge gameId={game.id} language={language} />
          <div className="min-h-[1rem]">
            {game.steam?.checkedAt && <p className="text-xs text-slate-400">{pt ? 'Consultado: ' : 'Checked: '}{new Date(game.steam.checkedAt).toLocaleString(pt ? 'pt-PT' : 'en-GB', { timeZone: 'Europe/Lisbon' })}</p>}
          </div>
          <div className="mt-auto flex flex-wrap gap-2">
            <button className={button} onClick={() => onOpenDetails(game)}>{pt ? 'Ver detalhes' : 'View details'}</button>
            <a href={game.link} target="_blank" rel="noopener noreferrer" className="p-2 text-sm text-sky-300">{pt ? 'Ver na Steam' : 'View on Steam'}</a>
            {!acquiredIds.includes(game.id) && <button className="p-2 text-sm text-rose-300" onClick={() => onToggleWishlist(game.id)}>{wishlistIds.includes(game.id) ? (pt ? 'Remover dos desejos' : 'Remove from wishlist') : (pt ? 'Adicionar aos desejos' : 'Add to wishlist')}</button>}
            <button disabled={acquiredIds.includes(game.id)} className="p-2 text-sm text-emerald-300 disabled:opacity-50" onClick={() => onMarkAcquired(game.id)}>{acquiredIds.includes(game.id) ? (pt ? 'Adquirido' : 'Owned') : (pt ? 'Marcar adquirido' : 'Mark owned')}</button>
          </div>
        </div>
      </article>)}
    </div>
  </section>;
}
