import { type ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';
import { lockScroll } from './scrollLock';
import { usePresence } from './usePresence';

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

/** Enquanto aberto: trava a rolagem, prende o Tab, fecha no Esc e devolve o foco a quem abriu. */
function useModal(open: boolean, box: React.RefObject<HTMLDivElement | null>, onCancel: () => void, danger?: boolean): void {
  const cancel = useRef(onCancel);
  useEffect(() => {
    cancel.current = onCancel;
  });
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    const unlock = lockScroll();
    const buttons = (): HTMLButtonElement[] => Array.from(box.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    box.current?.querySelector<HTMLButtonElement>(danger ? '[data-cancel]' : '[data-ok]')?.focus();
    const trap = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cancel.current();
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        const all = buttons();
        const at = all.indexOf(document.activeElement as HTMLButtonElement);
        all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
      }
    };
    document.addEventListener('keydown', trap, true);
    return () => {
      document.removeEventListener('keydown', trap, true);
      unlock();
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [open, box, danger]);
}

function Dialog({ pending, open, closing, onClose }: { pending: Pending; open: boolean; closing: boolean; onClose: (ok: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useModal(open, box, () => onClose(false), pending.danger);
  return (
    <div className={`scrim${closing ? ' closing' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && onClose(false)}>
      <div ref={box} className={`dlg${pending.danger ? ' danger' : ''}`} role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
        <div className="dlg-head">
          <h2 id="dlg-t">{pending.title}</h2>
          <button type="button" className="mbtn" aria-label="Fechar" onClick={() => onClose(false)}><Icon name="x-lg" /></button>
        </div>
        <div className="dlg-body" id="dlg-d">{pending.body}</div>
        <div className="acts">
          <Button variant="secondary" data-cancel onClick={() => onClose(false)}>{pending.cancel ?? 'Cancelar'}</Button>
          <Button variant={pending.danger ? 'danger' : 'primary'} data-ok onClick={() => onClose(true)}>{pending.ok ?? 'Confirmar'}</Button>
        </div>
      </div>
    </div>
  );
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [open, setOpen] = useState(false);
  const { mounted, closing } = usePresence(open, 140);
  const ask = useCallback<Confirm>(
    (options) =>
      new Promise((resolve) => {
        setPending({ ...options, resolve });
        setOpen(true);
      }),
    [],
  );
  const close = (ok: boolean): void => {
    pending?.resolve(ok);
    setOpen(false);
  };
  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {mounted && pending && <Dialog pending={pending} open={open} closing={closing} onClose={close} />}
    </ConfirmContext.Provider>
  );
}
