import { useRef, useState } from 'react';
import { Button } from '../../ui/Button';
import { readMinutes, wordsOf } from '../../lib/reading';

interface Props {
  value: string;
  error?: string;
  onChange: (value: string) => void;
  onScroll: (ratio: number) => void;
}

type Wrap = { kind: 'wrap'; mark: string } | { kind: 'prefix'; mark: string };

/** Texto da matéria em marcação simples. A barra aplica negrito, itálico, intertítulo, citação, lista e link sobre a seleção. */
export function BodyField({ value, error, onChange, onScroll }: Props) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [url, setUrl] = useState('https://');
  const [linkError, setLinkError] = useState('');

  const edit = (apply: (selected: string) => string): void => {
    const el = area.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b } = el;
    const next = value.slice(0, a) + apply(value.slice(a, b)) + value.slice(b);
    onChange(next);
    requestAnimationFrame(() => el.focus());
  };

  const format = (f: Wrap): void =>
    edit((s) => {
      if (f.kind === 'wrap') return `${f.mark}${s || 'texto'}${f.mark}`;
      return (s || 'texto').split('\n').map((line) => `${f.mark}${line.replace(/^(### |> |- )/, '')}`).join('\n');
    });

  const applyLink = (): void => {
    if (!/^https?:\/\/[^\s)]+\.[^\s)]+$/.test(url)) {
      setLinkError('Escreva um endereço que comece com http:// ou https://.');
      return;
    }
    setLinkError('');
    edit((s) => `[${s || 'link'}](${url})`);
    setLinkOpen(false);
  };

  const words = wordsOf(value);
  const tools: [string, string, Wrap][] = [
    ['Negrito', 'N', { kind: 'wrap', mark: '**' }], ['Itálico', 'I', { kind: 'wrap', mark: '*' }],
    ['Intertítulo', 'Intertítulo', { kind: 'prefix', mark: '### ' }], ['Citação', '“ ”', { kind: 'prefix', mark: '> ' }], ['Lista', 'Lista', { kind: 'prefix', mark: '- ' }],
  ];

  return (
    <div className="field">
      <span className="lab" id="lab-body">Texto</span>
      <div>
        <div className="toolbar" role="toolbar" aria-label="Formatação" aria-controls="f-body">
          {tools.map(([label, text, f]) => (
            <button key={label} type="button" aria-label={label} onClick={() => format(f)}>{label === 'Negrito' ? <b>{text}</b> : label === 'Itálico' ? <i>{text}</i> : text}</button>
          ))}
          <button type="button" aria-label="Link" aria-expanded={linkOpen} aria-controls="link-row" onClick={() => setLinkOpen((v) => !v)}>Link</button>
        </div>
        {linkOpen && (
          <div className="link-row" id="link-row">
            <label htmlFor="f-link">Endereço do link</label>
            <input className="input" id="f-link" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} autoComplete="off" aria-describedby="e-link" />
            <Button small onClick={applyLink}>Aplicar</Button>
            <p className={`err${linkError ? ' on' : ''}`} id="e-link" role="alert">{linkError}</p>
          </div>
        )}
        <textarea
          ref={area}
          id="f-body"
          className="textarea"
          style={{ minHeight: 320 }}
          value={value}
          placeholder="Comece a escrever a matéria aqui."
          aria-labelledby="lab-body"
          aria-describedby="e-body h-body"
          aria-invalid={error ? true : undefined}
          onChange={(e) => onChange(e.target.value)}
          onScroll={(e) => onScroll(e.currentTarget.scrollTop / Math.max(1, e.currentTarget.scrollHeight - e.currentTarget.clientHeight))}
        />
      </div>
      <p className={`err${error ? ' on' : ''}`} id="e-body" role="alert">{error}</p>
      <p className="hint" id="h-body">{words} palavra{words === 1 ? '' : 's'} · {readMinutes(words)} min de leitura</p>
    </div>
  );
}
