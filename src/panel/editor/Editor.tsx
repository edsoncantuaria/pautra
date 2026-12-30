import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { InfoTip } from '../../ui/InfoTip';
import { Select } from '../../ui/Select';
import { DateTimeField } from '../../ui/DateTimeField';
import { useConfirm } from '../../ui/Dialogs';
import type { MenuItem } from '../../ui/Menu';
import { useToast } from '../../ui/Toasts';
import { parseLocalInput, toLocalInput } from '../../lib/time';
import { categoryInput, fieldErrors } from '../../lib/validation';
import { Button } from '../../ui/Button';
import { ApiError, api } from '../api';
import { ErrorBox } from '../common';
import { createLatest } from '../latest';
import { useMe } from '../PanelShell';
import type { Article, Category, Member } from '../types';
import { BodyField } from './BodyField';
import { CoverField } from './CoverField';
import { EditorBar } from './EditorBar';
import { Preview } from './Preview';
import { type Draft, draftErrors, emptyDraft, fromArticle, publishErrors, sameDraft, toPayload } from './draft';
import { useAutosave } from './useAutosave';

type When = 'now' | 'later';
const FIELD_ID: Record<string, string> = { title: 'f-title', dek: 'f-dek', categoryId: 'f-edit', body: 'f-body' };

export function Editor({ id }: { id: string | null }) {
  const { me, refresh } = useMe();
  const notify = useToast();
  const confirm = useConfirm();
  const isReporter = me.user.role === 'reporter';
  const [article, setArticle] = useState<Article | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft(me.user.id));
  const [saved, setSaved] = useState<Draft>(emptyDraft(me.user.id));
  const [categories, setCategories] = useState<Category[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(id !== null);
  const [error, setError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [when, setWhen] = useState<When>('now');
  const [whenValue, setWhenValue] = useState(() => toLocalInput(Date.now() + 24 * 3600_000));
  const [pane, setPane] = useState<'escrever' | 'previa'>('escrever');
  const preview = useRef<HTMLElement>(null);
  const [latest] = useState(createLatest);
  const [attempt, setAttempt] = useState(0);
  const [newCategory, setNewCategory] = useState('');
  const articleId = article?.id ?? null;
  const live = article?.status === 'published';

  const adopt = useCallback((next: Article): void => {
    setArticle(next);
    const d = fromArticle(next);
    setSaved(d);
    if (!id) history.replaceState(null, '', `/painel/editor/${next.id}`);
  }, [id]);

  useEffect(() => {
    const signal = latest.next();
    const load = async (): Promise<void> => {
      try {
        const [cats, team, found] = await Promise.all([
          api.get<{ items: Category[] }>('/newsroom/categories', signal),
          isReporter ? Promise.resolve({ members: [] as Member[] }) : api.get<{ members: Member[] }>('/newsroom/team', signal),
          id ? api.get<Article>(`/articles/${id}`, signal) : Promise.resolve(null),
        ]);
        if (signal.aborted) return;
        setError(null);
        setCategories(cats.items);
        setMembers(team.members);
        if (found) {
          setArticle(found);
          const d = fromArticle(found);
          setDraft(d);
          setSaved(d);
          if (found.scheduledAt) {
            setWhen('later');
            setWhenValue(toLocalInput(found.scheduledAt));
          }
        }
        const query = new URLSearchParams(location.search);
        if (query.get('quando') === 'agendar') setWhen('later');
        const focus = { editoria: 'f-edit', dek: 'f-dek', quando: 'f-when' }[query.get('foco') ?? ''];
        if (focus) setTimeout(() => document.getElementById(focus)?.focus(), 50);
      } catch (e) {
        if (signal.aborted) return;
        setError(e instanceof Error ? e.message : 'Falha ao carregar a matéria.');
      }
      setLoading(false);
    };
    void load();
    return latest.cancel;
  }, [id, isReporter, attempt, latest]);

  const save = useAutosave({ draft, articleId, saved, paused: live === true, onSaved: adopt });
  const patch = (p: Partial<Draft>): void => setDraft((d) => ({ ...d, ...p }));
  const dirty = !sameDraft(draft, saved);
  const errors = useMemo(() => (attempted ? publishErrors(draft) : draft.title ? draftErrors(draft) : {}), [attempted, draft]);

  const persist = async (): Promise<Article> => {
    const next = articleId ? await api.put<Article>(`/articles/${articleId}`, toPayload(draft)) : await api.post<Article>('/articles', toPayload(draft));
    adopt(next);
    return next;
  };

  const run = async (work: () => Promise<void>, failure: string): Promise<void> => {
    setBusy(true);
    try {
      await work();
      void refresh();
    } catch (e) {
      notify(e instanceof ApiError ? e.message : failure, true);
    } finally {
      setBusy(false);
    }
  };

  const guard = (): boolean => {
    setAttempted(true);
    const problems = publishErrors(draft);
    const first = Object.keys(problems)[0];
    if (!first) return true;
    notify(`Não dá para publicar: ${Object.values(problems)[0] ?? ''}`, true);
    document.getElementById(FIELD_ID[first] ?? 'f-title')?.focus();
    return false;
  };

  const act = (): void => {
    if (isReporter) {
      void run(async () => {
        const base = await persist();
        adopt(await api.post<Article>(`/articles/${base.id}/status`, { status: 'review' }));
        notify('Enviada para revisão. A editoria decide quando vai ao ar.');
      }, 'Não foi possível enviar para revisão.');
      return;
    }
    if (!guard()) return;
    if (live) {
      void run(async () => { await persist(); notify('Matéria atualizada no ar. Cache limpo.'); }, 'Não foi possível atualizar.');
    } else if (when === 'later') {
      const at = parseLocalInput(whenValue);
      if (!at || at <= Date.now()) {
        notify('Escolha um horário no futuro.', true);
        document.getElementById('f-when')?.focus();
        return;
      }
      void run(async () => {
        const base = await persist();
        adopt(await api.post<Article>(`/articles/${base.id}/schedule`, { at }));
        notify('Agendada. Vai ao ar sozinha no horário marcado.');
      }, 'Não foi possível agendar.');
    } else {
      void run(async () => {
        const base = await persist();
        adopt(await api.post<Article>(`/articles/${base.id}/publish`, { slot: 'auto' }));
        notify(<><b>No ar.</b> Cache da home limpo.</>);
      }, 'Não foi possível publicar.');
    }
  };

  const setStatus = (status: 'draft' | 'review', text: string): void => {
    if (articleId) void run(async () => { adopt(await api.post<Article>(`/articles/${articleId}/status`, { status })); notify(text); }, 'Não foi possível mudar o estado.');
  };

  const unpublish = async (): Promise<void> => {
    if (!articleId) return;
    const ok = await confirm({ title: 'Retirar do ar?', danger: true, ok: 'Retirar do ar', body: <p>A matéria sai do site, do app e da busca e o cache é limpo agora. O texto volta para rascunho.</p> });
    if (ok) await run(async () => { adopt(await api.post<Article>(`/articles/${articleId}/unpublish`)); notify('Matéria retirada do ar.'); }, 'Não foi possível retirar do ar.');
  };

  const remove = async (): Promise<void> => {
    if (!articleId) return;
    const ok = await confirm({ title: 'Apagar esta matéria?', danger: true, ok: 'Apagar matéria', body: <p><b>{draft.title}</b> será apagada com todo o texto. Esta ação não tem desfazer.</p> });
    if (!ok) return;
    await run(async () => { await api.del(`/articles/${articleId}`); location.assign('/painel'); }, 'Não foi possível apagar.');
  };

  const createCategory = async (): Promise<void> => {
    const parsed = categoryInput.safeParse({ name: newCategory });
    if (!parsed.success) {
      notify(fieldErrors(parsed.error).name ?? 'Nome inválido.', true);
      return;
    }
    await run(async () => {
      await api.post('/newsroom/categories', parsed.data);
      const { items } = await api.get<{ items: Category[] }>('/newsroom/categories');
      setCategories(items);
      patch({ categoryId: items.find((c) => c.name === parsed.data.name)?.id ?? '' });
      setNewCategory('');
    }, 'Não foi possível criar a editoria.');
  };

  const menu: MenuItem[] = [];
  if (article && article.status !== 'published' && article.status !== 'review') menu.push({ label: 'Enviar para revisão', onSelect: () => setStatus('review', 'Matéria em revisão.') });
  if (article && (article.status === 'review' || article.status === 'scheduled')) menu.push({ label: article.status === 'scheduled' ? 'Cancelar agendamento' : 'Voltar para rascunho', onSelect: () => setStatus('draft', 'Matéria voltou para rascunho.') });
  if (article && live && !isReporter) menu.push({ label: 'Retirar do ar', danger: true, onSelect: () => void unpublish() });
  if (article && !isReporter) menu.push({ sep: true }, { label: 'Apagar matéria', danger: true, onSelect: () => void remove() });

  const status = article?.status ?? 'draft';
  const label = isReporter ? 'Enviar para revisão' : live ? 'Atualizar' : when === 'later' ? 'Agendar' : 'Publicar';
  const noChanges = live === true && !dirty;
  const categoryName = categories.find((c) => c.id === draft.categoryId)?.name ?? '';
  const authorName = members.find((m) => m.userId === draft.authorId)?.name ?? (draft.authorId === me.user.id ? me.user.name : article?.authorName ?? '');
  const authorPhotoUrl = members.find((m) => m.userId === draft.authorId)?.photoUrl ?? (draft.authorId === me.user.id ? me.user.photoUrl : article?.authorPhotoUrl ?? null);
  const scrollPreview = (ratio: number): void => {
    const el = preview.current;
    if (el) el.scrollTop = ratio * (el.scrollHeight - el.clientHeight);
  };
  const err = (key: string) => <p className={`err${errors[key] ? ' on' : ''}`} id={`e-${key}`} role="alert">{errors[key] ?? ''}</p>;

  if (loading) return <main id="main" className="wrap"><p className="meta" role="status">Abrindo a matéria…</p></main>;
  if (error) {
    return (
      <main id="main" className="wrap">
        <ErrorBox title="Não foi possível abrir a matéria" message={error} onRetry={() => { setLoading(true); setAttempt((n) => n + 1); }} />
        <p className="meta"><a href="/painel">Voltar à Mesa</a></p>
      </main>
    );
  }

  return (
    <main id="main" className="wrap ed-main">
      <EditorBar title={draft.title} status={status} save={save} menu={menu} note={noChanges ? 'Sem mudanças a publicar' : null}
        primary={{ label, disabled: noChanges, busy, onClick: act }} />
      <h1 className="sr">Editor de matéria</h1>
      <div className="tabs pane-tabs" role="tablist" aria-label="Editor ou prévia">
        {(['escrever', 'previa'] as const).map((key) => (
          <button key={key} type="button" role="tab" aria-selected={pane === key} onClick={() => setPane(key)}>{key === 'escrever' ? 'Editor' : 'Prévia'}</button>
        ))}
      </div>
      <div className="ed" id="ed" data-pane={pane}>
        <form className="ed-form" id="form" noValidate onSubmit={(e) => { e.preventDefault(); act(); }}>
          <div className="field">
            <div className="lab-row"><label htmlFor="f-title">Título</label><span className="count" aria-hidden="true">{draft.title.length}/140</span></div>
            <textarea className="textarea t-title" id="f-title" rows={2} maxLength={140} value={draft.title} placeholder="Ex.: Ponte do Rio Pardo reabre após 14 meses de obra" autoComplete="off" aria-describedby="e-title" aria-invalid={errors.title ? true : undefined} onChange={(e) => patch({ title: e.target.value })} />
            {err('title')}
          </div>
          <div className="field">
            <div className="lab-row"><label htmlFor="f-dek">Linha fina</label><span className="count" aria-hidden="true">{draft.dek.length}/220</span></div>
            <textarea className="textarea t-dek" id="f-dek" rows={3} maxLength={220} value={draft.dek} placeholder="Uma ou duas frases que resumem a matéria" aria-describedby="e-dek h-dek" aria-invalid={errors.dek ? true : undefined} onChange={(e) => patch({ dek: e.target.value })} />
            {err('dek')}
            <p className="hint" id="h-dek">Aparece na capa, na busca e no push.</p>
          </div>
          <div className="ed-grid2">
            <div className="field">
              <label htmlFor="f-edit">Editoria</label>
              <Select id="f-edit" value={draft.categoryId} describedBy="e-categoryId" invalid={Boolean(errors.categoryId)} options={[{ value: '', label: 'Escolha uma editoria' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]} onChange={(v) => patch({ categoryId: v })} />
              {err('categoryId')}
              {categories.length === 0 && !isReporter && (
                <div className="quick-cat">
                  <label className="sr" htmlFor="f-newcat">Nome da primeira editoria</label>
                  <input className="input" id="f-newcat" value={newCategory} placeholder="Nome da primeira editoria" autoComplete="off" onChange={(e) => setNewCategory(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void createCategory(); } }} />
                  <Button variant="secondary" small onClick={() => void createCategory()}>Criar editoria</Button>
                </div>
              )}
            </div>
            <div className="field">
              <label htmlFor="f-auth">Autoria</label>
              <Select id="f-auth" value={draft.authorId} disabled={isReporter} options={isReporter || members.length === 0 ? [{ value: me.user.id, label: me.user.name }] : members.map((m) => ({ value: m.userId, label: m.name }))} onChange={(v) => patch({ authorId: v })} />
            </div>
          </div>
          <CoverField draft={draft} onChange={patch} />
          <BodyField value={draft.body} error={errors.body} onChange={(body) => patch({ body })} onScroll={scrollPreview} />
          {!live && !isReporter && (
            <fieldset className="when-set">
              <legend className="lab">Quando vai ao ar <InfoTip text="Agendadas entram sozinhas na capa, no primeiro espaço livre, no horário marcado (Brasília)." label="Como funciona o agendamento" /></legend>
              <label className="check"><input type="radio" name="when" checked={when === 'now'} onChange={() => setWhen('now')} /> Publicar agora e encaixar na capa</label>
              <label className="check"><input type="radio" name="when" checked={when === 'later'} onChange={() => setWhen('later')} /> Agendar para depois</label>
              {when === 'later' && (
                <div className="field when-field">
                  <label htmlFor="f-when">Data e hora</label>
                  <DateTimeField id="f-when" value={whenValue} onChange={setWhenValue} />
                </div>
              )}
            </fieldset>
          )}
        </form>
        <Preview ref={preview} draft={draft} categoryName={categoryName} authorName={authorName} authorPhotoUrl={authorPhotoUrl} />
      </div>
    </main>
  );
}
