import { type FormEvent, useState } from 'react';
import { InfoTip } from '../../ui/InfoTip';
import { Select } from '../../ui/Select';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/Toasts';
import { fieldErrors, newsroomInput } from '../../lib/validation';
import { ApiError, api } from '../api';
import { useMe } from '../PanelShell';

const LOCALES = [
  { value: 'pt-BR', label: 'Português (Brasil)', flag: '/flags/br.svg', code: 'PT' },
  { value: 'en', label: 'English', flag: '/flags/us.svg', code: 'EN' },
  { value: 'es', label: 'Español', flag: '/flags/es.svg', code: 'ES' },
] as const;
const TTLS = [[30, '30 segundos'], [60, '60 segundos'], [300, '5 minutos']] as const;

/** Nome, frase, idioma e tempo de cache do portal: um formulário só, salvo de uma vez. */
export function PortalSection() {
  const { me, refresh } = useMe();
  const notify = useToast();
  const [form, setForm] = useState({ name: me.newsroom.name, tagline: me.newsroom.tagline, locale: me.newsroom.locale, cacheTtl: me.newsroom.cacheTtl });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const parsed = newsroomInput.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await api.put('/me/newsroom', parsed.data);
      await refresh();
      notify(<><b>Ajustes salvos.</b> O cache do portal foi limpo.</>);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fields).length) setErrors(err.fields);
      notify(err instanceof ApiError ? err.message : 'Não foi possível salvar.', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <section className="set-sec" id="portal" aria-labelledby="h-portal">
        <h2 id="h-portal">Portal</h2>
        <div className="field">
          <label htmlFor="s-name">Nome do portal</label>
          <input className="input" id="s-name" value={form.name} autoComplete="off" aria-describedby="e-name" aria-invalid={errors.name ? true : undefined} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <p className={`err${errors.name ? ' on' : ''}`} id="e-name" role="alert">{errors.name}</p>
        </div>
        <div className="field">
          <label htmlFor="s-slogan">Frase sob o nome</label>
          <input className="input" id="s-slogan" value={form.tagline} autoComplete="off" aria-describedby="e-slogan" onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
          <p className={`err${errors.tagline ? ' on' : ''}`} id="e-slogan" role="alert">{errors.tagline}</p>
        </div>
        <div className="ed-grid2">
          <div className="field">
            <label htmlFor="s-lang">Idioma do portal</label>
            <Select id="s-lang" value={form.locale} options={LOCALES.map((o) => ({ ...o }))} onChange={(v) => setForm({ ...form, locale: v as typeof form.locale })} />
          </div>
          <div className="field">
            <label htmlFor="s-dom">Endereço</label>
            <input className="input" id="s-dom" value={`/j/${me.newsroom.slug}`} readOnly aria-describedby="h-dom" />
            <p className="hint" id="h-dom">Domínio próprio é ligado na publicação do portal.</p>
          </div>
        </div>
        <div className="kv">
          <span className="k"><label htmlFor="s-ttl">Tempo de cache da home</label> <InfoTip label="Como funciona o cache e os índices" text="Ao publicar, o cache das páginas afetadas é limpo. O tempo abaixo vale só para a leitura comum, quando ninguém publicou nada. A listagem usa índices por (status, publicada em) e por (editoria, status, publicada em)." /></span>
          <Select id="s-ttl" style={{ width: 'auto' }} value={String(form.cacheTtl)} options={TTLS.map(([v, l]) => ({ value: String(v), label: l }))} onChange={(v) => setForm({ ...form, cacheTtl: Number(v) as typeof form.cacheTtl })} />
        </div>
        <div className="kv"><span className="k">Limpar cache ao publicar</span><span className="v">Ligado, sempre</span></div>
        <div className="kv"><span className="k">Paginação das editorias</span><span className="v">Por cursor</span></div>
        <div style={{ marginTop: 16 }}><Button type="submit" loading={busy}>Salvar alterações</Button></div>
      </section>
    </form>
  );
}
