import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon';
import { StateChevron } from './StateChevron';
import { useFloating } from './useFloating';
import { usePresence } from './usePresence';

export interface SelectOption {
  value: string;
  label: string;
  flag?: string;
  code?: string;
}

interface Props {
  id: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  describedBy?: string;
  invalid?: boolean;
  style?: React.CSSProperties;
}

/** Seletor do produto (listbox): nunca o `<select>` nativo. Setas, Home/End, Enter/Espaço, Esc e busca por letra. */
export function Select({ id, value, options, onChange, disabled, describedBy, invalid, style }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const selected = Math.max(0, options.findIndex((o) => o.value === value));
  const current = options[selected];
  const list = useRef<HTMLUListElement>(null);
  const { mounted, closing } = usePresence(open, 110);
  useFloating(open, list);

  useEffect(() => {
    if (!open) return;
    setActive(selected);
    const away = (e: MouseEvent): void => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open, selected]);

  const pick = (index: number): void => {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    setOpen(false);
    button.current?.focus();
  };

  const onKey = (e: KeyboardEvent): void => {
    if (disabled) return;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'Escape' || e.key === 'Tab') {
      setOpen(false);
      if (e.key === 'Escape') button.current?.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      setActive(e.key === 'Home' ? 0 : options.length - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(active);
    } else if (e.key.length === 1) {
      const at = options.findIndex((o, i) => i > active && o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      const wrap = at >= 0 ? at : options.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (wrap >= 0) setActive(wrap);
    }
  };

  return (
    <span className="sel" ref={root} style={style} onKeyDown={onKey}>
      <button
        ref={button}
        type="button"
        className="select"
        id={id}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={mounted ? listId : undefined}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        aria-label={current?.flag ? `${current.code ?? ''}, ${current.label}` : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        {current?.flag ? (
          <span className="sel-val sel-flag"><img className="flag" src={current.flag} alt="" width="20" height="15" />{current.code}</span>
        ) : (
          <span className="sel-val">{current?.label ?? ''}</span>
        )}
        <StateChevron open={open} className="sel-chev" />
      </button>
      {mounted && (
        <ul ref={list} className={`sel-list${closing ? ' closing' : ''}`} id={listId} role="listbox" aria-labelledby={id}>
          {options.map((option, i) => (
            <li
              key={option.value || `opt-${i}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === selected}
              className={`sel-opt${i === active ? ' active' : ''}${i === selected ? ' chosen' : ''}`}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(i);
              }}
            >
              <span className="sel-opt-label">{option.flag && <img className="flag" src={option.flag} alt="" width="20" height="15" />}{option.label}</span>
              {i === selected && <span className="sel-mark"><Icon name="check2" /></span>}
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}
