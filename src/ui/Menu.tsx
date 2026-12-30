import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon';
import { StateChevron } from './StateChevron';
import { useFloating } from './useFloating';
import { usePresence } from './usePresence';

export type MenuItem =
  | { head: string }
  | { sep: true }
  | { label: ReactNode; hint?: string; danger?: boolean; href?: string; onSelect?: () => void };

interface Props {
  items: MenuItem[];
  label: string;
  /** Texto do botão; sem ele o botão é o de três pontos. `lead` é o avatar ou a marca à esquerda. */
  trigger?: { text: string; className?: string; sub?: string; chevron?: boolean; lead?: ReactNode; prefix?: string };
  className?: string;
}

const isHead = (i: MenuItem): i is { head: string } => 'head' in i;
const isSep = (i: MenuItem): i is { sep: true } => 'sep' in i;

function Entry({ item, onPick }: { item: MenuItem; onPick: (action?: () => void) => void }) {
  if (isSep(item)) return <div className="sep" role="separator" />;
  if (isHead(item)) return <div className="mh" role="presentation">{item.head}</div>;
  const content = (
    <>
      {item.label}
      {item.hint && <span className="hint">{item.hint}</span>}
    </>
  );
  const common = { role: 'menuitem', tabIndex: -1, className: item.danger ? 'dng' : '' };
  return item.href ? (
    <a {...common} href={item.href}>{content}</a>
  ) : (
    <button type="button" {...common} onClick={() => onPick(item.onSelect)}>{content}</button>
  );
}

/** Menu de ações: teclado (setas, Esc, Tab), foco devolvido ao botão e fecha ao clicar fora. */
export function Menu({ items, label, trigger, className = '' }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const { mounted, closing } = usePresence(open, 110);
  useFloating(open, list);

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

  const pick = (action?: () => void): void => {
    setOpen(false);
    button.current?.focus();
    action?.();
  };

  return (
    <span className={`menu ${className}`.trim()} ref={root} onKeyDown={onKey}>
      <button
        ref={button}
        type="button"
        className={`mbtn ${trigger?.className ?? ''}`.trim()}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={mounted ? id : undefined}
        aria-label={trigger ? undefined : label}
        onClick={() => setOpen((v) => !v)}
      >
        {trigger ? (
          <>
            {trigger.lead}
            {trigger.prefix && <span className="sr">{trigger.prefix} </span>}
            <span className="bt">{trigger.text}</span>
            {trigger.chevron && <StateChevron open={open} className="chev" />}
            {trigger.sub && <span className="sub">{trigger.sub}</span>}
          </>
        ) : (
          <Icon name="three-dots" />
        )}
      </button>
      {mounted && (
        <div ref={list} className={`mlist${closing ? ' closing' : ''}`} id={id} role="menu" aria-label={label}>
          {items.map((item, i) => <Entry key={i} item={item} onPick={pick} />)}
        </div>
      )}
    </span>
  );
}
