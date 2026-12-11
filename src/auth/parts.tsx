import { type ReactNode, useState } from 'react';
import { Seal } from '../ui/Seal';

const strengthOf = (v: string): number => [v.length >= 8, /[a-z]/.test(v) && /[A-Z]/.test(v), /\d/.test(v), /[^A-Za-z0-9]/.test(v)].filter(Boolean).length;

/** Lado escuro com a marca e o texto de cada tela, mais o formulário à direita. */
export function AuthFrame({ kicker, headline, children }: { kicker: string; headline: ReactNode; children: ReactNode }) {
  return (
    <div className="auth">
      <aside className="auth-art">
        <a className="brand" href="/" aria-label="Tiragem, página inicial"><Seal />Tiragem</a>
        <div><p className="kicker" style={{ color: '#E9CDB8', marginBottom: 12 }}>{kicker}</p><p className="big">{headline}</p></div>
        <div className="cols-mini">
          <p>Rascunho, revisão, agenda e ar no mesmo lugar.</p>
          <p>A capa é montada como um espelho de jornal.</p>
          <p>Push só para quem escolheu a editoria.</p>
        </div>
      </aside>
      <main id="main" className="auth-form">{children}</main>
    </div>
  );
}

interface FieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

export function Field({ id, label, error, hint, children }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <p className="hint" id={`h-${id}`}>{hint}</p>}
      <p className={`err${error ? ' on' : ''}`} id={`e-${id}`} role="alert">{error}</p>
    </div>
  );
}

interface PasswordProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: 'current-password' | 'new-password';
  error?: string;
  hint?: string;
  meter?: boolean;
}

/** Campo de senha com mostrar/ocultar e, no cadastro, medidor de força. */
export function PasswordField({ id, label, value, onChange, autoComplete, error, hint, meter }: PasswordProps) {
  const [shown, setShown] = useState(false);
  const score = strengthOf(value);
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <div className="input-wrap">
        <input className="input" id={id} type={shown ? 'text' : 'password'} value={value} autoComplete={autoComplete} style={{ paddingRight: 76 }} aria-invalid={error ? true : undefined} aria-describedby={`${hint ? `h-${id} ` : ''}e-${id}`} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="toggle" aria-pressed={shown} onClick={() => setShown((v) => !v)}>{shown ? 'Ocultar' : 'Mostrar'}</button>
      </div>
      {meter && <div className="strength" aria-hidden="true">{[0, 1, 2, 3].map((n) => <i key={n} className={n < score ? 'on' : ''} />)}</div>}
    </Field>
  );
}

/** Só aceita caminhos do próprio painel: evita redirecionar para outro site. */
export const safeNext = (value: string | null): string => (value && /^\/painel(\/[\w./-]*)?$/.test(value) ? value : '/painel');
