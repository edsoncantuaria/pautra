import { type FormEvent, useEffect, useState } from 'react';
import { Button } from '../ui/Button';
import { forgotInput, resetInput, fieldErrors } from '../lib/validation';
import { ApiError, api } from '../panel/api';
import { AuthFrame, Field, PasswordField } from './parts';

const RESEND_SECONDS = 30;

function maskEmail(email: string): string {
  const [user = '', domain = ''] = email.split('@');
  return `${user.slice(0, 1)}${'*'.repeat(Math.max(user.length - 1, 2))}@${domain}`;
}

function AskStep() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const send = async (e?: FormEvent): Promise<void> => {
    e?.preventDefault();
    const parsed = forgotInput.safeParse({ email });
    if (!parsed.success) {
      setError(fieldErrors(parsed.error).email ?? 'E-mail inválido.');
      document.getElementById('email')?.focus();
      return;
    }
    setError('');
    setBusy(true);
    try {
      await api.post('/auth/forgot', parsed.data);
      setSentTo(parsed.data.email);
      setWait(RESEND_SECONDS);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível enviar o e-mail. Tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <>
        <h1 tabIndex={-1} ref={(el) => el?.focus()}>Confira seu e-mail</h1>
        <p className="lede sub">Se {maskEmail(sentTo)} tiver uma conta, o link chega em instantes.</p>
        <p className="muted" style={{ marginBottom: 16 }}>Não chegou? Olhe a caixa de spam. O link anterior deixa de valer quando você pede outro.</p>
        <Button variant="secondary" disabled={wait > 0} loading={busy} onClick={() => void send()}>{wait > 0 ? `Reenviar em ${wait} s` : 'Reenviar e-mail'}</Button>
        <div className="auth-links"><a href="/entrar">← Voltar para entrar</a></div>
      </>
    );
  }
  return (
    <>
      <h1>Recuperar senha</h1>
      <p className="lede sub">Um link de uso único foi enviado para o e-mail da conta. Ele vale por 1 hora.</p>
      <div role="alert">{error && !/válido/.test(error) && <div className="banner"><p><b>{error}</b></p></div>}</div>
      <form onSubmit={(e) => void send(e)} noValidate>
        <Field id="email" label="E-mail da conta" error={/válido/.test(error) ? error : undefined}>
          <input className="input" id="email" type="email" value={email} autoComplete="username" aria-invalid={error ? true : undefined} aria-describedby="e-email" onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Button type="submit" block loading={busy}>Enviar link</Button>
      </form>
      <div className="auth-links"><a href="/entrar">← Voltar para entrar</a></div>
    </>
  );
}

function ResetStep({ token }: { token: string }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [alert, setAlert] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const parsed = resetInput.safeParse({ token, password });
    if (!parsed.success) {
      setError(fieldErrors(parsed.error).password ?? 'Senha inválida.');
      document.getElementById('pw')?.focus();
      return;
    }
    setError('');
    setBusy(true);
    try {
      await api.post('/auth/reset', parsed.data);
      setDone(true);
    } catch (err) {
      setAlert(err instanceof ApiError ? err.message : 'Não foi possível trocar a senha. Tente de novo.');
      setBusy(false);
    }
  };

  if (done) {
    return (
      <>
        <h1>Senha trocada</h1>
        <p className="lede sub">Entre com a senha nova. As sessões abertas antes foram encerradas.</p>
        <a className="btn block" href="/entrar"><span className="lbl">Entrar na redação</span></a>
      </>
    );
  }
  return (
    <>
      <h1>Criar senha nova</h1>
      <p className="lede sub">Escolha uma senha que você não usa em outro lugar.</p>
      <div role="alert">{alert && <div className="banner"><p><b>{alert}</b> <a href="/recuperar">Pedir outro link</a></p></div>}</div>
      <form onSubmit={(e) => void submit(e)} noValidate>
        <PasswordField id="pw" label="Senha nova" value={password} onChange={setPassword} autoComplete="new-password" error={error} hint="Pelo menos 8 caracteres, com letra e número." meter />
        <Button type="submit" block loading={busy}>Trocar senha</Button>
      </form>
    </>
  );
}

export function Recover() {
  const token = new URLSearchParams(location.search).get('token');
  return (
    <AuthFrame kicker="Senha esquecida" headline={<>Sem pressa: <em>a mesa espera</em> por você.</>}>
      {token ? <ResetStep token={token} /> : <AskStep />}
    </AuthFrame>
  );
}
