import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useConfirm } from '../../ui/Dialogs';
import { useToast } from '../../ui/Toasts';
import { ApiError, api } from '../api';
import { useDebounced } from '../hooks';
import { useMe } from '../PanelShell';
import { type Article, type MirrorSlot, SLOT_LABELS } from '../types';
import { Mirror } from './Mirror';
import { Queue } from './Queue';
import { missingOf } from './QueueItem';

type Pane = 'fila' | 'espelho';

export function Mesa() {
  const { me, refresh } = useMe();
  const notify = useToast();
  const confirm = useConfirm();
  const [articles, setArticles] = useState<Article[]>([]);
  const [slots, setSlots] = useState<MirrorSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [term, setTerm] = useState('');
  const [pane, setPane] = useState<Pane>('fila');
  const [hidden, setHidden] = useState<string[]>([]);
  const [banner, setBanner] = useState<{ article: Article; missing: string[] } | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [cacheFresh, setCacheFresh] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const debounced = useDebounced(term);
  const canPublish = me.user.role !== 'reporter';

  const load = useCallback(async () => {
    try {
      const [queue, mirror] = await Promise.all([
        api.get<{ items: Article[] }>(`/articles?q=${encodeURIComponent(debounced)}`),
        api.get<{ slots: MirrorSlot[] }>('/newsroom/mirror'),
      ]);
      setArticles(queue.items);
      setSlots(mirror.slots);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao carregar.');
    } finally {
      setLoading(false);
    }
  }, [debounced]);

  useEffect(() => {
    void load();
  }, [load]);

  const occupied = useMemo(() => Object.fromEntries(slots.map((s) => [s.slot, s.article?.id ?? null])), [slots]);
  const candidates = useMemo(() => articles.filter((a) => !a.slot && (a.status === 'published' || (a.status !== 'scheduled' && !missingOf(a).length))), [articles]);

  const afterChange = async (): Promise<void> => {
    setCacheFresh(true);
    await Promise.all([load(), refresh()]);
  };

  const place = async (article: Article, slot: string): Promise<void> => {
    if (article.status !== 'published' && missingOf(article).length) {
      setBanner({ article, missing: missingOf(article) });
      notify(`Publicação bloqueada: falta ${missingOf(article).join(' e ')}.`, true);
      return;
    }
    setBanner(null);
    if (matchMedia('(max-width:820px)').matches) setPane('espelho');
    try {
      const wasLive = article.status === 'published';
      const displaced = slots.find((s) => s.slot === slot)?.article;
      if (wasLive) await api.put(`/newsroom/mirror/${slot}`, { articleId: article.id });
      else await api.post(`/articles/${article.id}/publish`, { slot });
      await afterChange();
      setFresh(slot);
      if (displaced && displaced.id !== article.id) notify(<><b>{displaced.title}</b> saiu da capa e continua no ar.</>);
      notify(wasLive ? <><b>{article.title}</b> agora está em {SLOT_LABELS[slot]}.</> : <><b>No ar.</b> “{article.title}” em {SLOT_LABELS[slot]}. Cache da home limpo.</>);
    } catch (e) {
      notify(e instanceof ApiError ? e.message : 'Não foi possível publicar.', true);
    }
  };

  useEffect(() => {
    const id = new URLSearchParams(location.search).get('publicar');
    const target = id ? articles.find((a) => a.id === id) : undefined;
    if (!target) return;
    history.replaceState(null, '', '/painel');
    api
      .post(`/articles/${target.id}/publish`, { slot: 'auto' })
      .then(() => {
        setCacheFresh(true);
        return Promise.all([load(), refresh()]);
      })
      .then(() => notify(<><b>No ar.</b> “{target.title}”.</>))
      .catch((e: unknown) => notify(e instanceof Error ? e.message : 'Falha ao publicar.', true));
  }, [articles, load, refresh, notify]);

  const unpublish = async (article: Article): Promise<void> => {
    const ok = await confirm({ title: 'Retirar do ar?', danger: true, ok: 'Retirar do ar', body: <p><b>{article.title}</b> sai do site, do app e da busca, e o cache de borda é limpo agora. O texto volta para rascunho e nada é apagado.</p> });
    if (!ok) return;
    try {
      await api.post(`/articles/${article.id}/unpublish`);
      await afterChange();
      notify('Matéria retirada do ar e salva como rascunho.');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Falha ao retirar do ar.', true);
    }
  };

  /** Apaga com 8 s para desfazer: a matéria some da fila na hora e a exclusão só vai ao servidor depois da janela. */
  const remove = async (article: Article): Promise<void> => {
    const ok = await confirm({ title: 'Apagar esta matéria?', danger: true, ok: 'Apagar matéria', body: <p><b>{article.title}</b> será apagada com todo o texto. Há 8 segundos para desfazer logo depois.</p> });
    if (!ok) return;
    let undone = false;
    setHidden((ids) => [...ids, article.id]);
    const restore = (): void => setHidden((ids) => ids.filter((id) => id !== article.id));
    setTimeout(() => {
      if (undone) return;
      api.del(`/articles/${article.id}`).then(() => load()).catch((e: unknown) => {
        restore();
        notify(e instanceof Error ? e.message : 'Falha ao apagar.', true);
      });
    }, 8000);
    notify('Matéria apagada.', false, { label: 'Desfazer', onClick: () => { undone = true; restore(); } });
  };

  const uncover = async (slot: string): Promise<void> => {
    const title = slots.find((s) => s.slot === slot)?.article?.title ?? '';
    try {
      await api.put(`/newsroom/mirror/${slot}`, { articleId: null });
      await afterChange();
      notify(<><b>{title}</b> saiu da capa e segue no ar.</>);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Falha ao tirar da capa.', true);
    }
  };

  const dropId = (id: string, slot: string): void => {
    const article = articles.find((a) => a.id === id);
    if (article && canPublish) void place(article, slot);
  };

  return (
    <main id="main" className="wrap">
      <div className="page-title">
        <div>
          <p className="kicker">{me.newsroom.name} · edição de {new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' }).format(new Date())} · {me.publishedToday === 1 ? '1 publicada hoje' : `${me.publishedToday} publicadas hoje`}</p>
          <h1 className="h-1">Mesa de pauta</h1>
        </div>
      </div>
      {banner && (
        <div id="banner" role="alert" aria-live="assertive">
          <div className="banner">
            <p><b>Não dá para publicar “{banner.article.title}”.</b> Falta {banner.missing.join(' e ')}. Complete no editor e tente de novo.</p>
            <a className="btn sec sm" href={`/painel/editor/${banner.article.id}`}><span className="lbl">Abrir no editor</span></a>
          </div>
        </div>
      )}
      <div className="tabs pane-tabs pane-tabs-all" role="tablist" aria-label="Painéis da mesa">
        {(['fila', 'espelho'] as const).map((key) => (
          <button key={key} type="button" role="tab" aria-selected={pane === key} onClick={() => setPane(key)}>{key === 'fila' ? 'Fila' : 'Espelho da home'}</button>
        ))}
      </div>
      <div className="mesa" id="mesa" data-pane={pane}>
        <Queue articles={articles.filter((a) => !hidden.includes(a.id))} occupied={occupied} loading={loading} error={error} term={term} onTerm={setTerm} onRetry={() => { setLoading(true); void load(); }}
          actions={{ canPublish, onPlace: (a, s) => void place(a, s), onUnpublish: (a) => void unpublish(a), onDelete: (a) => void remove(a) }} />
        <Mirror slots={slots} candidates={candidates} fresh={fresh} cacheFresh={cacheFresh} sheet={sheet} canPublish={canPublish} portalHref={`/j/${me.newsroom.slug}`}
          onPlace={(a, s) => void place(a, s)} onUncover={(s) => void uncover(s)} onUnpublish={(a) => void unpublish(a)} onDropId={dropId} />
      </div>
    </main>
  );
}
