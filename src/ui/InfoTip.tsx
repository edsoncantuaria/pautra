import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { useFloating } from './useFloating';
import { usePresence } from './usePresence';

/** Explicação curta em popover: abre no clique, fecha com Esc ou clicando fora. */
export function InfoTip({ text, label = 'Explicação' }: { text: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const { mounted, closing } = usePresence(open, 110);
  useFloating(open, pop);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent): void => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <span className="info" ref={root}>
      <button type="button" aria-expanded={open} aria-label={label} onClick={() => setOpen((v) => !v)}>
        <Icon name="info-circle" />
      </button>
      <span role="status">
        {mounted && (
          <div ref={pop} className={`pop${closing ? ' closing' : ''}`}>
            {text}
          </div>
        )}
      </span>
    </span>
  );
}
