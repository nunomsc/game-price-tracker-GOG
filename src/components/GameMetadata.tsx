import type { Game } from '../data/gamesData';

export function GameMetadata({ game, language }: { game: Game; language: 'pt' | 'en' }) {
  const pt = language === 'pt';
  const data = game.gog;
  if (!data) return <p className="text-sm text-slate-400">{pt
    ? 'Clique em “Atualizar da GOG” no catálogo para carregar a ficha deste jogo.'
    : 'Click “Update from GOG” in the catalog to load this game’s information.'}</p>;

  const unknown = pt ? 'Não indicado' : 'Not specified';
  const systems: Record<string, string> = { windows: 'Windows', mac: 'macOS', osx: 'macOS', linux: 'Linux' };
  const rows = [
    [pt ? 'Géneros' : 'Genres', data.genres?.join(', ')],
    [pt ? 'Estúdio' : 'Developer', data.developers?.join(', ')],
    [pt ? 'Editora' : 'Publisher', data.publishers?.join(', ')],
    [pt ? 'Lançamento' : 'Release date', data.releaseDate && Number.isFinite(Date.parse(data.releaseDate))
      ? new Intl.DateTimeFormat(pt ? 'pt-PT' : 'en-GB', { timeZone: 'UTC' }).format(new Date(data.releaseDate)) : null],
    [pt ? 'Sistemas operativos' : 'Operating systems', data.operatingSystems?.map(os => systems[os] || os).join(', ')],
  ];
  const covers = [
    { url: data.coverHorizontal, label: pt ? 'Capa horizontal' : 'Landscape cover' },
    { url: data.coverVertical, label: pt ? 'Capa vertical' : 'Portrait cover' },
  ].filter(cover => !!cover.url);

  return <section className="space-y-5" aria-label={pt ? 'Informações do jogo' : 'Game information'}>
    <h3 className="font-semibold text-base text-slate-100">{pt ? 'Informações do jogo' : 'Game information'}</h3>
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
      <h4 className="mb-2 text-sm text-slate-400">{pt ? 'Capas da GOG' : 'GOG covers'}</h4>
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
    <p className="text-sm text-slate-500">{pt ? 'Fonte: ' : 'Source: '}<a href={game.link} target="_blank" rel="noopener noreferrer" className="underline">GOG</a></p>
  </section>;
}
