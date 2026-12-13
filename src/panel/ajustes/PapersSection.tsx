import { type FormEvent, useState } from 'react';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/Toasts';
import { fieldErrors, newsroomInput } from '../../lib/validation';
import { ApiError, api } from '../api';
import { useMe } from '../PanelShell';

/** Quem escreve para mais de um jornal cria o próximo aqui e troca pelo seletor do cabeçalho. */
export function PapersSection() {
  const { me } = useMe();
  const notify = useToast();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const parsed = newsroomInput.pick({ name: true }).safeParse({ name });
    if (!parsed.success) {
      setError(fieldErrors(parsed.error).name ?? 'Nome inválido.');
      document.getElementById('s-paper')?.focus();
      return;
    }
    setError('');
    setBusy(true);
    try {
      await api.post('/me/newsrooms', parsed.data);
      location.assign('/painel');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível criar o jornal.');
      notify('Não foi possível criar o jornal.', true);
      setBusy(false);
    }
  };

  return (
    <section className="set-sec" id="jornais" aria-labelledby="h-jornais">
      <h2 id="h-jornais">Seus jornais</h2>
      {me.newsrooms.map((n) => (
        <div className="kv" key={n.id}><span className="k">{n.name}<br /><span className="meta" style={{ fontWeight: 400 }}>/j/{n.slug}</span></span><span className="v">{n.id === me.newsroom.id ? 'aberto agora' : ''}</span></div>
      ))}
      <form className="field" onSubmit={(e) => void create(e)} style={{ marginTop: 16, display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'end' }} noValidate>
        <div style={{ display: 'grid', gap: 6 }}>
          <label htmlFor="s-paper">Novo jornal</label>
          <input className="input" id="s-paper" value={name} autoComplete="off" aria-describedby="e-paper" aria-invalid={error ? true : undefined} onChange={(e) => setName(e.target.value)} />
          <p className={`err${error ? ' on' : ''}`} id="e-paper" role="alert">{error}</p>
        </div>
        <Button type="submit" variant="secondary" loading={busy}>Criar jornal</Button>
      </form>
    </section>
  );
}
