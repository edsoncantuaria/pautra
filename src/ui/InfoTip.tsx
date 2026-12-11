import { useEffect, useRef, useState } from 'react';

/** Explicação curta em popover ⓘ: abre no clique, fecha com Esc ou clicando fora. */
export function InfoTip({ text, label = 'Explicação' }: { text: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);

  useEffect(() => {
    if (!open) return;
    const rect = pop.current?.getBoundingClientRect();
    if (rect) setShift(rect.left < 12 ? 12 - rect.left : rect.right > innerWidth - 12 ? innerWidth - 12 - rect.right : 0);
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
        <span>i</span>
      </button>
      <div ref={pop} className={`pop${open ? ' on' : ''}`} role="status" style={{ transform: `translateX(calc(-50% + ${shift}px))` }}>
        {text}
      </div>
    </span>
  );
}
