import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { Button } from '../ui/Button';

/** Campo de busca padrão das listas do painel. */
export function SearchBox({ id, label, value, onChange, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="field" style={{ margin: 0, minWidth: 'min(340px,100%)' }}>
      <label className="sr" htmlFor={id}>{label}</label>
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
      <Button variant="secondary" small onClick={onRetry}>Tentar de novo</Button>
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

/** Carrega um recurso e guarda estado de carregando/erro; `reload` refaz sem piscar o esqueleto. */
export function useLoad<T>(fetcher: () => Promise<T>, deps: unknown[]): Loaded<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fetcher, deps);
  const reload = useCallback(async () => {
    try {
      setData(await run());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao carregar.');
    } finally {
      setLoading(false);
    }
  }, [run]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, loading, reload };
}
