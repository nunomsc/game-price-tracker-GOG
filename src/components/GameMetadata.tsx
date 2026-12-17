import type { Game } from '../data/gamesData';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchSteamGame, isSteamGame } from '../lib/steamCatalog';
import { getMemoryTrackedGames } from '../lib/indexedDbStorage';

export function GameMetadata({ game, language, onUpdateGame }: { game: Game; language: 'pt' | 'en'; onUpdateGame?: (game: Game) => void }) {
  const pt = language === 'pt';
  const steam = isSteamGame(game);
  const store = steam ? 'Steam' : 'GOG';
  const data = steam ? game.steam?.metadata : game.gog;
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const currentGame = useRef(game);
  currentGame.current = game;
  const request = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    if (!onUpdateGame || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true); setFailed(false);
    try {
      const fetched = await fetchSteamGame(game.id.slice(6), controller.signal);
      controller.signal.throwIfAborted();
      const current = getMemoryTrackedGames().find(item => item.id === game.id) || currentGame.current;
      // Refresh the information without changing the saved price, history or custom cover.
      onUpdateGame({ ...current, steam: { ...(current.steam || fetched.steam!), metadata: fetched.steam!.metadata } });
    } catch { if (!controller.signal.aborted) setFailed(true); }
    finally {
      if (request.current === controller) { request.current = null; setLoading(false); }
    }
  }, [game.id, onUpdateGame]);
  useEffect(() => {
    setFailed(false);
    setLoading(false);
    if (steam && !data) void refresh();
    return () => { request.current?.abort(); request.current = null; };
  }, [game.id, steam, !!data, refresh]);

  const controls = steam && onUpdateGame && <div className="space-y-2">
    <button type="button" disabled={loading} onClick={() => void refresh()} className="rounded-lg border border-sky-500/30 px-3 py-2 text-sm text-sky-300 disabled:opacity-50">
      {loading ? (pt ? 'A carregar ficha Steam…' : 'Loading Steam details…') : (pt ? 'Atualizar ficha Steam' : 'Update Steam details')}
    </button>
    {failed && <p role="alert" className="text-sm text-rose-400">{pt ? 'Não foi possível carregar a ficha. Tente novamente.' : 'Could not load game details. Please try again.'}</p>}
  </div>;
  if (!data) return <div className="space-y-3">{controls}<p className="text-sm text-slate-400">{steam
    ? (pt ? 'A ficha será preenchida com os dados disponíveis na Steam.' : 'Details will be filled with information available on Steam.')
    : (pt ? 'Clique em “Atualizar da GOG” no catálogo para carregar a ficha deste jogo.' : 'Click “Update from GOG” in the catalog to load this game’s information.')}</p></div>;

  const unknown = pt ? 'Não indicado' : 'Not specified';
  const systems: Record<string, string> = { windows: 'Windows', mac: 'macOS', osx: 'macOS', linux: 'Linux' };
  const rows = [
    [pt ? 'Géneros' : 'Genres', data.genres?.join(', ')],
    [pt ? 'Estúdio' : 'Developer', data.developers?.join(', ')],
    [pt ? 'Editora' : 'Publisher', data.publishers?.join(', ')],
    [pt ? 'Lançamento' : 'Release date', data.releaseDateText || (data.releaseDate && Number.isFinite(Date.parse(data.releaseDate))
      ? new Intl.DateTimeFormat(pt ? 'pt-PT' : 'en-GB', { timeZone: 'UTC' }).format(new Date(data.releaseDate)) : null)],
    [pt ? 'Sistemas operativos' : 'Operating systems', data.operatingSystems?.map(os => systems[os] || os).join(', ')],
  ];
  const covers = [
    { url: data.coverHorizontal, label: pt ? 'Capa horizontal' : 'Landscape cover' },
    { url: data.coverVertical, label: pt ? 'Capa vertical' : 'Portrait cover' },
  ].filter(cover => !!cover.url);

  return <section className="space-y-5" aria-label={pt ? 'Informações do jogo' : 'Game information'}>
    <h3 className="font-semibold text-base text-slate-100">{pt ? 'Informações do jogo' : 'Game information'}</h3>
    {controls}
    {data.description && <p className="text-sm leading-relaxed text-slate-300">{data.description}</p>}
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-800 bg-slate-900/40 p-4">
      {rows.map(([label, value]) => <div key={label}>
        <dt className="text-sm text-slate-400">{label}</dt>
        <dd className="mt-1 text-base text-slate-100">{value || unknown}</dd>
      </div>)}
    </dl>
    <div>
      <h4 className="mb-2 text-sm text-slate-400">{pt ? 'Funcionalidades' : 'Features'}</h4>
      <div className="flex flex-wrap gap-2">
        {data.features?.length ? data.features.map(feature => <span key={feature} className="rounded-full border border-sky-500/20 bg-sky-500/10 px-3 py-1 text-sm text-sky-200">{feature}</span>)
          : <p className="text-sm text-slate-400">{unknown}</p>}
      </div>
    </div>
    {covers.length > 0 && <div>
      <h4 className="mb-2 text-sm text-slate-400">{pt ? `Capas da ${store}` : `${store} covers`}</h4>
      <div className="grid grid-cols-2 gap-3">
        {covers.map(cover => <a key={cover.label} href={cover.url!} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-slate-800 bg-slate-900 p-2 focus-visible:outline focus-visible:outline-sky-400">
          <img src={cover.url!} alt={`${game.name} — ${cover.label}`} loading="lazy" className="h-36 w-full object-contain" referrerPolicy="no-referrer" />
          <span className="mt-2 block text-sm text-slate-300">{cover.label}</span>
        </a>)}
      </div>
    </div>}
    {!!data.screenshots?.length && <div>
      <h4 className="mb-2 text-sm text-slate-400">Screenshots ({data.screenshots.length})</h4>
      <p className="mb-3 text-sm text-slate-500">{pt ? 'Clique numa imagem para abrir num novo separador.' : 'Click an image to open it in a new tab.'}</p>
      <div className="grid grid-cols-2 gap-3">
        {data.screenshots.map((url, index) => <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="overflow-hidden rounded-lg border border-slate-800 focus-visible:outline focus-visible:outline-sky-400">
          <img src={url} alt={`${game.name} — screenshot ${index + 1}`} loading="lazy" decoding="async" className="aspect-video w-full object-cover" referrerPolicy="no-referrer" />
        </a>)}
      </div>
    </div>}
    <p className="text-sm text-slate-500">{pt ? 'Fonte: ' : 'Source: '}<a href={game.link} target="_blank" rel="noopener noreferrer" className="underline">{store}</a></p>
  </section>;
}
