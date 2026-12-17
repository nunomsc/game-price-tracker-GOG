import { useEffect, useId, useState } from 'react';
import { PRICE_ALERTS_EVENT, parseTargetPrice, readPriceAlerts, setPriceAlert } from '../lib/priceAlerts';

export function PriceAlertControl({ userId, gameId, language }: { userId: string; gameId: string; language: 'pt' | 'en' }) {
  const id = useId();
  const [value, setValue] = useState('');
  const [saved, setSaved] = useState<number | null>(null);
  const [error, setError] = useState('');
  const pt = language === 'pt';
  useEffect(() => {
    const refresh = () => {
      try {
        const target = readPriceAlerts().find(item => item.userId === userId && item.gameId === gameId)?.target ?? null;
        setSaved(target);
        setValue(target === null ? '' : target.toFixed(2));
      } catch { setError(pt ? 'Não foi possível ler o alerta.' : 'Could not load the alert.'); }
    };
    refresh();
    window.addEventListener(PRICE_ALERTS_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => { window.removeEventListener(PRICE_ALERTS_EVENT, refresh); window.removeEventListener('storage', refresh); };
  }, [userId, gameId, pt]);
  const save = (target: number | null) => {
    try { setPriceAlert(userId, gameId, target); setError(''); }
    catch { setError(pt ? 'Não foi possível guardar o alerta. Tente novamente.' : 'Could not save the alert. Please retry.'); }
  };
  return <form className="mt-4 space-y-2" onSubmit={event => {
    event.preventDefault();
    const target = parseTargetPrice(value);
    if (target === null) { setError(pt ? 'Introduza um valor igual ou superior a zero, com até duas casas decimais.' : 'Enter a non-negative amount with up to two decimal places.'); return; }
    save(target);
  }}>
    <label htmlFor={id} className="block text-xs text-slate-300">{pt ? 'Avisar a este preço ou abaixo (€)' : 'Alert at this price or below (€)'}</label>
    <div className="flex gap-2">
      <input id={id} inputMode="decimal" value={value} onChange={event => setValue(event.target.value)} placeholder="10,00" aria-invalid={!!error} aria-describedby={`${id}-status`} className="min-w-0 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm" />
      <button type="submit" className="rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950">{pt ? 'Guardar' : 'Save'}</button>
      {saved !== null && <button type="button" onClick={() => save(null)} className="text-xs text-rose-300">{pt ? 'Desativar' : 'Disable'}</button>}
    </div>
    <p id={`${id}-status`} role={error ? 'alert' : 'status'} className={`text-xs ${error ? 'text-rose-400' : 'text-slate-400'}`}>
      {error || (saved === null ? (pt ? 'Sem alerta definido.' : 'No alert set.') : (pt ? `Alerta ativo: ${saved.toFixed(2)} €. Guardado neste navegador.` : `Active alert: €${saved.toFixed(2)}. Saved in this browser.`))}
    </p>
  </form>;
}
