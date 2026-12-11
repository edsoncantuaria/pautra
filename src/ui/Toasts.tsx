import { type ReactNode, createContext, useCallback, useContext, useMemo, useState } from 'react';

interface Toast {
  id: number;
  text: ReactNode;
  bad: boolean;
}

type Notify = (text: ReactNode, bad?: boolean) => void;
const ToastContext = createContext<Notify>(() => undefined);

export const useToast = (): Notify => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const notify = useCallback<Notify>((text, bad = false) => {
    const id = Date.now() + Math.random();
    setItems((list) => [...list, { id, text, bad }]);
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), bad ? 6500 : 4200);
  }, []);
  const value = useMemo(() => notify, [notify]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast${t.bad ? ' bad' : ''}`} role={t.bad ? 'alert' : undefined}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
