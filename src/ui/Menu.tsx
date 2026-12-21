import { Ellipsis } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { StateChevron } from './StateChevron';

export type MenuItem =
  | { head: string }
  | { sep: true }
  | { label: ReactNode; hint?: string; danger?: boolean; href?: string; onSelect?: () => void };

interface Props {
  items: MenuItem[];
  label: string;
  /** Texto do botão; sem ele o botão é o ⋯ de 44×44. */
  trigger?: { text: string; className?: string; sub?: string; chevron?: boolean };
  className?: string;
}

const isHead = (i: MenuItem): i is { head: string } => 'head' in i;
const isSep = (i: MenuItem): i is { sep: true } => 'sep' in i;

/** Menu de ações (⋯): teclado (setas, Esc, Tab), foco devolvido ao botão e fecha ao clicar fora. */
export function Menu({ items, label, trigger, className = '' }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    const away = (e: MouseEvent): void => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
    }
    if (e.key === 'Tab') setOpen(false);
    if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const nodes = Array.from(root.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? []);
      const at = nodes.indexOf(document.activeElement as HTMLElement);
      nodes[(at + (e.key === 'ArrowDown' ? 1 : -1) + nodes.length) % nodes.length]?.focus();
    }
  };

  return (
    <span className={`menu ${className}`} ref={root} onKeyDown={onKey}>
      <button
        ref={button}
        type="button"
        className={`mbtn ${trigger?.className ?? ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-label={trigger ? undefined : label}
        onClick={() => setOpen((v) => !v)}
      >
        {trigger ? (
          <>
            <span className="bt">{trigger.text}</span>
            {trigger.chevron && <StateChevron open={open} className="chev" />}
            {trigger.sub && <span className="sub">{trigger.sub}</span>}
          </>
        ) : (
          <Ellipsis size={18} aria-hidden="true" />
        )}
      </button>
      <div className={`mlist${open ? ' on' : ''}`} id={id} role="menu" aria-label={label}>
        {items.map((item, i) => {
          if (isSep(item)) return <div key={i} className="sep" role="separator" />;
          if (isHead(item)) return <div key={i} className="mh" role="presentation">{item.head}</div>;
          const content = (
            <>
              {item.label}
              {item.hint && <span className="muted" style={{ marginLeft: 'auto', fontSize: 14 }}>{item.hint}</span>}
            </>
          );
          const common = { role: 'menuitem', tabIndex: -1, className: item.danger ? 'dng' : '' };
          return item.href ? (
            <a key={i} {...common} href={item.href}>{content}</a>
          ) : (
            <button
              key={i}
              type="button"
              {...common}
              onClick={() => {
                setOpen(false);
                button.current?.focus();
                item.onSelect?.();
              }}
            >
              {content}
            </button>
          );
        })}
      </div>
    </span>
  );
}
