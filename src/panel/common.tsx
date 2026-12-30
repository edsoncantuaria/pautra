import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { createLatest } from './latest';

/** Campo de busca padrão das listas do painel. */
export function SearchBox({ id, label, value, onChange, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="search-field">
      <label className="sr" htmlFor={id}>{label}</label>
      <Icon name="search" />
      <input className="input" id={id} type="search" value={value} placeholder={placeholder} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function EmptyBox({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function ErrorBox({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
  return (
    <div className="errbox" role="alert">
      <h3>{title}</h3>
      <p>{message}</p>
      <Button variant="secondary" small onClick={onRetry}>Tentar novamente</Button>
    </div>
  );
}

export function LoadingBox({ label }: { label: string }) {
  return (
    <div className="skel" role="status" aria-label={label}>
      <div className="sk w1" /><div className="sk w2" /><div className="sk w3" />
    </div>
  );
}

export interface Loaded<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => Promise<void>;
}

/** Carrega um recurso e guarda estado de carregando/erro; `reload` refaz sem piscar o esqueleto. `fetcher` precisa ser estável (função de módulo). */
export function useLoad<T>(fetcher: (signal: AbortSignal) => Promise<T>): Loaded<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [latest] = useState(createLatest);
  const reload = useCallback(async () => {
    const signal = latest.next();
    try {
      const value = await fetcher(signal);
      if (signal.aborted) return;
      setData(value);
      setError(null);
    } catch (e) {
      if (signal.aborted) return;
      setError(e instanceof Error ? e.message : 'Falha ao carregar.');
    }
    setLoading(false);
  }, [fetcher, latest]);
  useEffect(() => {
    void reload();
    return latest.cancel;
  }, [reload, latest]);
  return { data, error, loading, reload };
}
