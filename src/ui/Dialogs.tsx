import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from './Button';

export interface ConfirmOptions {
  title: string;
  body: ReactNode;
  ok?: string;
  cancel?: string;
  danger?: boolean;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;
const ConfirmContext = createContext<Confirm>(async () => false);

/** Confirmação no modal do produto (alertdialog); nunca `window.confirm`. */
export const useConfirm = (): Confirm => useContext(ConfirmContext);

interface Pending extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

function Dialog({ pending, onClose }: { pending: Pending; onClose: (ok: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const previous = useRef<Element | null>(document.activeElement);

  useEffect(() => {
    const buttons = Array.from(box.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    (pending.danger ? buttons[0] : buttons[buttons.length - 1])?.focus();
    const trap = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose(false);
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
        buttons[(at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
      }
    };
    document.addEventListener('keydown', trap, true);
    const opener = previous.current;
    return () => {
      document.removeEventListener('keydown', trap, true);
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [onClose, pending.danger]);

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose(false)}>
      <div ref={box} className={`dlg${pending.danger ? ' danger' : ''}`} role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
        <h2 id="dlg-t">{pending.title}</h2>
        <div id="dlg-d">{pending.body}</div>
        <div className="acts">
          <Button variant="secondary" small onClick={() => onClose(false)}>{pending.cancel ?? 'Cancelar'}</Button>
          <Button variant={pending.danger ? 'danger' : 'primary'} small onClick={() => onClose(true)}>{pending.ok ?? 'Confirmar'}</Button>
        </div>
      </div>
    </div>
  );
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const ask = useCallback<Confirm>((options) => new Promise((resolve) => setPending({ ...options, resolve })), []);
  const close = useCallback(
    (ok: boolean) => {
      pending?.resolve(ok);
      setPending(null);
    },
    [pending],
  );
  const value = useMemo(() => ask, [ask]);
  return (
    <ConfirmContext.Provider value={value}>
      {children}
      {pending && <Dialog pending={pending} onClose={close} />}
    </ConfirmContext.Provider>
  );
}
