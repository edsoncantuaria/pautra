import { type FormEvent, useState } from 'react';
import { Button } from '../ui/Button';
import { fieldErrors, loginInput } from '../lib/validation';
import { ApiError, api } from '../panel/api';
import { AuthFrame, Field, PasswordField, safeNext } from './parts';
import { useInvite } from './useInvite';

export function Login() {
  const params = new URLSearchParams(location.search);
  const invite = useInvite(params.get('convite'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [alert, setAlert] = useState('');
  const [busy, setBusy] = useState(false);
  const shownEmail = email || invite?.email || '';

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const parsed = loginInput.safeParse({ email: shownEmail, password, invite: params.get('convite') ?? undefined });
    if (!parsed.success) {
      const found = fieldErrors(parsed.error);
      setErrors(found);
      document.getElementById(found.email ? 'email' : 'pw')?.focus();
      return;
    }
    setErrors({});
    setAlert('');
    setBusy(true);
    try {
      await api.post('/auth/login', parsed.data);
      location.assign(safeNext(params.get('de')));
    } catch (err) {
      setAlert(err instanceof ApiError ? err.message : 'Não foi possível entrar. Tente de novo.');
      setBusy(false);
    }
  };

  return (
    <AuthFrame kicker="Acesso à redação" headline={<>A próxima edição <em>está esperando</em> na mesa.</>}>
      <h1>{invite ? `Entrar em ${invite.newsroom}` : 'Entrar na redação'}</h1>
      <p className="lede sub">{invite ? 'Entre com a conta que recebeu o convite.' : 'Use o e-mail da sua conta no portal.'}</p>
      <div role="alert">{alert && <div className="banner"><p><b>{alert}</b></p></div>}</div>
      <form onSubmit={(e) => void submit(e)} noValidate>
        <Field id="email" label="E-mail" error={errors.email}>
          <input className="input" id="email" type="email" value={shownEmail} autoComplete="username" aria-invalid={errors.email ? true : undefined} aria-describedby="e-email" onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <PasswordField id="pw" label="Senha" value={password} onChange={setPassword} autoComplete="current-password" error={errors.password} />
        <Button type="submit" block loading={busy}>Entrar</Button>
      </form>
      <div className="auth-links"><a href="/recuperar">Recuperar senha</a><a href={`/registrar${location.search}`}>Criar conta do portal</a></div>
    </AuthFrame>
  );
}
