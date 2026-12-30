import { type ReactNode, createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Icon } from './Icon';

interface Toast {
  id: number;
  text: ReactNode;
  bad: boolean;
  action?: ToastAction;
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

type Notify = (text: ReactNode, bad?: boolean, action?: ToastAction) => void;
const ToastContext = createContext<Notify>(() => undefined);

export const useToast = (): Notify => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const notify = useCallback<Notify>((text, bad = false, action) => {
    const id = Date.now() + Math.random();
    setItems((list) => [...list, { id, text, bad, action }]);
    // Erro fica até a pessoa fechar; os demais somem sozinhos.
    if (!bad) setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), action ? 8000 : 4200);
  }, []);
  const dismiss = (id: number): void => setItems((list) => list.filter((t) => t.id !== id));
  const value = useMemo(() => notify, [notify]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast${t.bad ? ' bad' : ''}`} role={t.bad ? 'alert' : undefined}>
            <span>{t.text}</span>
            {t.action && (
              <button
                type="button"
                className="toast-act"
                onClick={() => {
                  t.action?.onClick();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
            {t.bad && (
              <button type="button" className="toast-x" aria-label="Fechar aviso" onClick={() => dismiss(t.id)}>
                <Icon name="x-lg" />
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
