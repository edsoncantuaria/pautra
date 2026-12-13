import { type FormEvent, useState } from 'react';
import { Button } from '../ui/Button';
import { fieldErrors, registerInput } from '../lib/validation';
import { ApiError, api } from '../panel/api';
import { AuthFrame, Field, PasswordField } from './parts';
import { useInvite } from './useInvite';

export function Register() {
  const token = new URLSearchParams(location.search).get('convite');
  const invite = useInvite(token);
  const [form, setForm] = useState({ name: '', newsroom: '', email: '', password: '', accept: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [alert, setAlert] = useState('');
  const [busy, setBusy] = useState(false);
  const email = form.email || invite?.email || '';
  const set = (patch: Partial<typeof form>): void => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const parsed = registerInput.safeParse({ name: form.name, newsroom: invite ? undefined : form.newsroom, email, password: form.password, invite: token ?? undefined, accept: form.accept });
    if (!parsed.success) {
      const found = fieldErrors(parsed.error);
      setErrors(found);
      const first = ['name', 'newsroom', 'email', 'password', 'accept'].find((k) => found[k]);
      document.getElementById(first === 'password' ? 'pw' : first === 'accept' ? 'ok' : first ?? 'nome')?.focus();
      return;
    }
    setErrors({});
    setAlert('');
    setBusy(true);
    try {
      await api.post('/auth/register', parsed.data);
      location.assign('/painel');
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fields).length) setErrors(err.fields);
      setAlert(err instanceof ApiError ? err.message : 'Não foi possível criar a conta. Tente de novo.');
      setBusy(false);
    }
  };

  return (
    <AuthFrame kicker={invite ? 'Convite' : 'Novo portal'} headline={invite ? <>Sua vaga na redação <em>está reservada</em>.</> : <>Seu jornal <em>no ar</em> ainda esta semana.</>}>
      <h1>{invite ? `Entrar na equipe de ${invite.newsroom}` : 'Criar conta do portal'}</h1>
      <p className="lede sub">{invite ? 'Crie sua senha para começar.' : 'Leva um minuto. As editorias e a equipe você ajusta depois.'}</p>
      <div role="alert">{alert && <div className="banner"><p><b>{alert}</b></p></div>}</div>
      <form onSubmit={(e) => void submit(e)} noValidate>
        <Field id="nome" label="Seu nome" error={errors.name}>
          <input className="input" id="nome" value={form.name} autoComplete="name" aria-invalid={errors.name ? true : undefined} aria-describedby="e-nome" onChange={(e) => set({ name: e.target.value })} />
        </Field>
        {!invite && (
          <Field id="newsroom" label="Nome do jornal ou portal" error={errors.newsroom}>
            <input className="input" id="newsroom" value={form.newsroom} autoComplete="organization" aria-invalid={errors.newsroom ? true : undefined} aria-describedby="e-newsroom" onChange={(e) => set({ newsroom: e.target.value })} />
          </Field>
        )}
        <Field id="email" label="E-mail" error={errors.email}>
          <input className="input" id="email" type="email" value={email} readOnly={Boolean(invite)} autoComplete="username" aria-invalid={errors.email ? true : undefined} aria-describedby="e-email" onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <PasswordField id="pw" label="Senha" value={form.password} onChange={(password) => set({ password })} autoComplete="new-password" error={errors.password} hint="Pelo menos 8 caracteres, com letra e número." meter />
        <label className="check"><input type="checkbox" id="ok" checked={form.accept} onChange={(e) => set({ accept: e.target.checked })} aria-describedby="e-accept" /><span>Li e aceito os termos de uso e a política de privacidade.</span></label>
        <p className={`err${errors.accept ? ' on' : ''}`} id="e-accept" role="alert">{errors.accept}</p>
        <div style={{ marginTop: 8 }}><Button type="submit" block loading={busy}>Criar conta</Button></div>
      </form>
      <div className="auth-links"><span className="muted" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44 }}>Já tem conta?</span><a href={`/entrar${location.search}`}>Entrar</a></div>
    </AuthFrame>
  );
}
