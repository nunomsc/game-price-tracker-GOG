import { useEffect, useState } from 'react';
import { getMemoryCustomPrices } from '../lib/indexedDbStorage';

export function LowestPriceBadge({ gameId, language }: { gameId: string; language: 'pt' | 'en' }) {
  const [, refresh] = useState(0);
  useEffect(() => {
    const handleSync = () => refresh(version => version + 1);
    window.addEventListener('supabase_realtime_sync', handleSync);
    window.addEventListener('gptracker_db_synced', handleSync);
    return () => {
      window.removeEventListener('supabase_realtime_sync', handleSync);
      window.removeEventListener('gptracker_db_synced', handleSync);
    };
  }, []);

  let lowest = Infinity;
  for (const point of getMemoryCustomPrices()[gameId] || []) {
    if (Number.isFinite(point.price) && point.price >= 0) lowest = Math.min(lowest, point.price);
  }
  if (!Number.isFinite(lowest)) return null;

  const price = new Intl.NumberFormat(language === 'pt' ? 'pt-PT' : 'en-IE', {
    style: 'currency', currency: 'EUR',
  }).format(lowest);

  return (
    <span
      title={language === 'pt' ? 'Preço mais baixo registado no histórico' : 'Lowest price recorded in history'}
      className="inline-flex rounded-full border border-violet-400/30 bg-slate-950/95 px-2.5 py-1 text-sm font-medium text-violet-200 shadow-sm"
    >
      {language === 'pt' ? 'Mínimo registado' : 'Recorded low'}: {price}
    </span>
  );
}
