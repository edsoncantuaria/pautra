import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';
import { StateChevron } from './StateChevron';
import { useFloating } from './useFloating';
import { usePresence } from './usePresence';

interface Props {
  id: string;
  /** "2026-12-12T07:30" no horário de Brasília, como o restante do editor. */
  value: string;
  onChange: (value: string) => void;
}

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const WEEK = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const pad = (n: number): string => String(n).padStart(2, '0');

interface Parts { year: number; month: number; day: number; hour: number; minute: number }

function parse(value: string): Parts {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (m) { const [, y, mo, d, h, mi] = m.map(Number) as [number, number, number, number, number, number]; return { year: y, month: mo - 1, day: d, hour: h, minute: mi }; }
  const now = new Date(Date.now() - 3 * 60 * 60 * 1000 + 60 * 60 * 1000);
  return { year: now.getUTCFullYear(), month: now.getUTCMonth(), day: now.getUTCDate(), hour: now.getUTCHours(), minute: 0 };
}

const format = (p: Parts): string => `${p.year}-${pad(p.month + 1)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;

/** Calendário e hora do produto: nunca o `datetime-local` nativo. Grade do mês, setas no teclado e hora em campos próprios. */
export function DateTimeField({ id, value, onChange }: Props) {
  const parts = parse(value);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState({ year: parts.year, month: parts.month });
  const root = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const calendar = useRef<HTMLDivElement>(null);
  const { mounted, closing } = usePresence(open, 110);
  useFloating(open, calendar);

  useEffect(() => {
    if (!open) return;
    setView({ year: parts.year, month: parts.month });
    const away = (e: MouseEvent): void => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const days = useMemo(() => {
    const first = new Date(Date.UTC(view.year, view.month, 1)).getUTCDay();
    const total = new Date(Date.UTC(view.year, view.month + 1, 0)).getUTCDate();
    return { first, total };
  }, [view]);

  const moveMonth = (delta: number): void => {
    const next = new Date(Date.UTC(view.year, view.month + delta, 1));
    setView({ year: next.getUTCFullYear(), month: next.getUTCMonth() });
  };

  const pickDay = (day: number): void => onChange(format({ ...parts, year: view.year, month: view.month, day }));

  const setTime = (key: 'hour' | 'minute', raw: string): void => {
    const n = Number(raw.replace(/\D/g, '').slice(0, 2));
    if (Number.isNaN(n)) return;
    onChange(format({ ...parts, [key]: Math.min(key === 'hour' ? 23 : 59, n) }));
  };

  const stepTime = (key: 'hour' | 'minute', delta: number): void => {
    const max = key === 'hour' ? 24 : 60;
    onChange(format({ ...parts, [key]: (parts[key] + delta + max) % max }));
  };

  const onGridKey = (e: KeyboardEvent): void => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const delta = moves[e.key];
    if (!delta) return;
    e.preventDefault();
    const buttons = Array.from(grid.current?.querySelectorAll<HTMLButtonElement>('.cal-day') ?? []);
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[Math.min(buttons.length - 1, Math.max(0, at + delta))]?.focus();
  };

  const label = `${pad(parts.day)} de ${MONTHS[parts.month]} de ${parts.year}, às ${pad(parts.hour)}:${pad(parts.minute)}`;

  return (
    <span className="dtf" ref={root} onKeyDown={(e) => e.key === 'Escape' && open && (setOpen(false), trigger.current?.focus())}>
      <button ref={trigger} type="button" className="select dtf-btn" id={id} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="sel-val tab-num">{label}</span>
        <StateChevron open={open} className="sel-chev" />
      </button>
      {mounted && (
        <div ref={calendar} className={`cal${closing ? ' closing' : ''}`} role="dialog" aria-label="Escolher data e hora">
          <div className="cal-head">
            <button type="button" className="cal-nav" aria-label="Mês anterior" onClick={() => moveMonth(-1)}><Icon name="chevron-left" /></button>
            <b>{MONTHS[view.month]} de {view.year}</b>
            <button type="button" className="cal-nav" aria-label="Próximo mês" onClick={() => moveMonth(1)}><Icon name="chevron-right" /></button>
          </div>
          <div className="cal-week" aria-hidden="true">{WEEK.map((d) => <span key={d}>{d}</span>)}</div>
          <div className="cal-grid" ref={grid} onKeyDown={onGridKey}>
            {Array.from({ length: days.first }, (_, i) => <span key={`v${i}`} />)}
            {Array.from({ length: days.total }, (_, i) => i + 1).map((day) => {
              const chosen = day === parts.day && view.month === parts.month && view.year === parts.year;
              return (
                <button
                  key={day}
                  type="button"
                  className={`cal-day tab-num${chosen ? ' chosen' : ''}`}
                  aria-pressed={chosen}
                  aria-label={`${day} de ${MONTHS[view.month]} de ${view.year}`}
                  onClick={() => pickDay(day)}
                >
                  {day}
                </button>
              );
            })}
          </div>
          <div className="cal-time">
            <span className="lab" id={`${id}-hora`}>Hora (Brasília)</span>
            <span className="time-ctl" role="group" aria-labelledby={`${id}-hora`}>
              <button type="button" className="time-step" aria-label="Uma hora a menos" onClick={() => stepTime('hour', -1)}><Icon name="dash-lg" /></button>
              <input className="time-in tab-num" aria-label="Hora" inputMode="numeric" value={pad(parts.hour)} onChange={(e) => setTime('hour', e.target.value)} />
              <span aria-hidden="true">:</span>
              <input className="time-in tab-num" aria-label="Minutos" inputMode="numeric" value={pad(parts.minute)} onChange={(e) => setTime('minute', e.target.value)} />
              <button type="button" className="time-step" aria-label="Uma hora a mais" onClick={() => stepTime('hour', 1)}><Icon name="plus-lg" /></button>
            </span>
            <button type="button" className="btn sm" onClick={() => { setOpen(false); trigger.current?.focus(); }}><span className="lbl">Pronto</span></button>
          </div>
        </div>
      )}
    </span>
  );
}
