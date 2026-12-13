import { type FormEvent, useState } from 'react';
import { fold } from '../../lib/slug';
import { Button } from '../../ui/Button';
import { useConfirm } from '../../ui/Dialogs';
import { Menu } from '../../ui/Menu';
import { Select } from '../../ui/Select';
import { Avatar } from '../../ui/Avatar';
import { useToast } from '../../ui/Toasts';
import { fieldErrors, inviteInput } from '../../lib/validation';
import { ApiError, api } from '../api';
import { EmptyBox, ErrorBox, LoadingBox, useLoad } from '../common';
import { useMe } from '../PanelShell';
import { type Member, ROLE_LABEL } from '../types';

interface Team {
  members: Member[];
  invites: { email: string; role: 'editor' | 'reporter'; expiresAt: number }[];
}

const fetchTeam = (): Promise<Team> => api.get<Team>('/newsroom/team');

export function TeamSection() {
  const { me } = useMe();
  const notify = useToast();
  const confirm = useConfirm();
  const team = useLoad(fetchTeam);
  const [term, setTerm] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'editor' | 'reporter'>('reporter');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const owner = me.user.role === 'owner';

  const fail = (e: unknown, fallback: string): void => notify(e instanceof ApiError ? e.message : fallback, true);

  const invite = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const parsed = inviteInput.safeParse({ email, role });
    if (!parsed.success) {
      setError(fieldErrors(parsed.error).email ?? 'E-mail inválido.');
      document.getElementById('s-mail')?.focus();
      return;
    }
    setError('');
    setSending(true);
    try {
      await api.post('/newsroom/team/invites', parsed.data);
      setEmail('');
      await team.reload();
      notify(<>Convite enviado para <b>{parsed.data.email}</b>.</>);
    } catch (err) {
      if (err instanceof ApiError && err.fields.email) setError(err.fields.email);
      fail(err, 'Não foi possível enviar o convite.');
    } finally {
      setSending(false);
    }
  };

  const changeRole = async (m: Member): Promise<void> => {
    const next = m.role === 'editor' ? 'reporter' : 'editor';
    try {
      await api.put(`/newsroom/team/${m.userId}`, { role: next });
      await team.reload();
      notify(<><b>{m.name}</b> agora é {ROLE_LABEL[next]}.</>);
    } catch (err) {
      fail(err, 'Não foi possível mudar o papel.');
    }
  };

  const remove = async (m: Member): Promise<void> => {
    const ok = await confirm({ title: 'Remover da equipe?', danger: true, ok: 'Remover pessoa', body: <p><b>{m.name}</b> perde o acesso ao painel agora. As matérias assinadas continuam publicadas.</p> });
    if (!ok) return;
    try {
      await api.del(`/newsroom/team/${m.userId}`);
      await team.reload();
      notify('Pessoa removida da equipe.');
    } catch (err) {
      fail(err, 'Não foi possível remover.');
    }
  };

  const q = fold(term);
  const shown = (team.data?.members ?? []).filter((m) => !q || fold(`${m.name} ${ROLE_LABEL[m.role]}`).includes(q));
  let body;
  if (team.loading) body = <LoadingBox label="Carregando a equipe" />;
  else if (team.error) body = <ErrorBox title="Não foi possível carregar a equipe" message={team.error} onRetry={() => void team.reload()} />;
  else if (!shown.length) body = <EmptyBox title="Ninguém encontrado">Nada combina com “{term}”.</EmptyBox>;
  else {
    body = shown.map((m) => (
      <div className="kv" key={m.userId}>
        <span className="k member"><Avatar name={m.name} photoUrl={m.photoUrl} size={40} /><span>{m.name}<br /><span className="meta" style={{ fontWeight: 400 }}>{ROLE_LABEL[m.role]} · {m.email}</span></span></span>
        {owner && m.role !== 'owner' && (
          <Menu label={`Ações de ${m.name}`} items={[{ label: m.role === 'editor' ? 'Tornar repórter' : 'Tornar editor(a)', onSelect: () => void changeRole(m) }, { sep: true }, { label: 'Remover da equipe…', danger: true, onSelect: () => void remove(m) }]} />
        )}
      </div>
    ));
  }

  return (
    <section className="set-sec" id="equipe" aria-labelledby="h-eq">
      <h2 id="h-eq">Equipe</h2>
      <div className="field">
        <label className="sr" htmlFor="s-tsearch">Buscar na equipe</label>
        <input className="input" id="s-tsearch" type="search" value={term} placeholder="Buscar por nome ou papel" autoComplete="off" onChange={(e) => setTerm(e.target.value)} />
      </div>
      <div>{body}</div>
      {(team.data?.invites.length ?? 0) > 0 && (
        <>
          <h3 className="h-3" style={{ margin: '16px 0 4px' }}>Convites pendentes</h3>
          {team.data?.invites.map((i) => <div className="kv" key={i.email}><span className="k">{i.email}</span><span className="v">{ROLE_LABEL[i.role]}</span></div>)}
        </>
      )}
      {owner ? (
        <form className="field" onSubmit={(e) => void invite(e)} style={{ marginTop: 16, display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 8, alignItems: 'end' }} noValidate>
          <div style={{ display: 'grid', gap: 6 }}>
            <label htmlFor="s-mail">Convidar por e-mail</label>
            <input className="input" id="s-mail" type="email" value={email} autoComplete="off" aria-describedby="e-mail" aria-invalid={error ? true : undefined} onChange={(e) => setEmail(e.target.value)} />
            <p className={`err${error ? ' on' : ''}`} id="e-mail" role="alert">{error}</p>
          </div>
          <div style={{ display: 'grid', gap: 6 }}>
            <label htmlFor="s-role">Papel</label>
            <Select id="s-role" value={role} options={[{ value: 'reporter', label: 'Repórter' }, { value: 'editor', label: 'Editor(a)' }]} onChange={(v) => setRole(v as typeof role)} />
          </div>
          <Button type="submit" variant="secondary" loading={sending}>Convidar</Button>
        </form>
      ) : <p className="hint" style={{ marginTop: 12 }}>Só a dona ou o dono do jornal convida e muda papéis.</p>}
    </section>
  );
}
