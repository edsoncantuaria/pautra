import { useMemo, useState } from 'react';
import { fold } from '../../lib/slug';
import { formatDate } from '../../lib/time';
import { Button } from '../../ui/Button';
import { useConfirm } from '../../ui/Dialogs';
import { InfoTip } from '../../ui/InfoTip';
import { Select } from '../../ui/Select';
import { useToast } from '../../ui/Toasts';
import { ApiError, api } from '../api';
import { EmptyBox, ErrorBox, LoadingBox, SearchBox, useLoad } from '../common';
import { useMe } from '../PanelShell';
import type { Article, PushOverview } from '../types';

const number = (n: number): string => n.toLocaleString('pt-BR');
const cut = (text: string): string => (text.length <= 70 ? text : `${text.slice(0, 69).replace(/\s+\S*$/, '')}…`);

const fetchOverview = (signal: AbortSignal): Promise<PushOverview> => api.get<PushOverview>('/newsroom/push', signal);
const fetchLive = (signal: AbortSignal): Promise<Article[]> =>
  api.get<{ items: Article[] }>('/articles', signal).then((r) => r.items.filter((a) => a.status === 'published'));

export function Push() {
  const { me } = useMe();
  const notify = useToast();
  const confirm = useConfirm();
  const overview = useLoad(fetchOverview);
  const live = useLoad(fetchLive);
  const [categoryId, setCategoryId] = useState('');
  const [articleId, setArticleId] = useState('');
  const [title, setTitle] = useState('');
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [term, setTerm] = useState('');
  const [tab, setTab] = useState<'nova' | 'envios'>('nova');

  const categories = overview.data?.categories ?? [];
  const category = categories.find((c) => c.id === categoryId) ?? categories[0];
  const articles = useMemo(() => (live.data ?? []).filter((a) => a.categoryId === category?.id), [live.data, category?.id]);
  const left = category && overview.data ? overview.data.dailyLimit - category.sentToday : 0;
  const invalid = title.trim().length < 10 || title.length > 70;

  const pick = (nextCategory: string, nextArticle: string): void => {
    setCategoryId(nextCategory);
    setArticleId(nextArticle);
    const found = (live.data ?? []).find((a) => a.id === nextArticle);
    setTitle(found ? cut(found.title) : '');
    setTouched(false);
  };

  const send = async (): Promise<void> => {
    setTouched(true);
    if (!category || invalid) {
      document.getElementById('p-title')?.focus();
      return;
    }
    const ok = await confirm({ title: `Enviar para ${number(category.audience)} leitores?`, ok: 'Enviar agora', body: <p>Todos que ligaram <b>{category.name}</b> receberão: “{title}”. Uma notificação enviada não pode ser recolhida.</p> });
    if (!ok) return;
    setSending(true);
    try {
      await api.post('/newsroom/push', { categoryId: category.id, articleId: articleId || null, title: title.trim() });
      await overview.reload();
      notify(<><b>Enviada</b> para {number(category.audience)} leitores de {category.name}.</>);
    } catch (e) {
      notify(e instanceof ApiError ? e.message : 'Não foi possível enviar a notificação.', true);
    } finally {
      setSending(false);
    }
  };

  const history = useMemo(() => {
    const q = fold(term);
    return (overview.data?.history ?? []).filter((h) => !q || fold(`${h.title} ${h.categoryName}`).includes(q));
  }, [overview.data, term]);

  let compose;
  if (overview.loading) compose = <LoadingBox label="Carregando editorias" />;
  else if (overview.error) compose = <ErrorBox title="Não foi possível carregar o push" message={overview.error} onRetry={() => void overview.reload()} />;
  else if (!categories.length) compose = <EmptyBox title="Crie uma editoria primeiro" action={<a className="btn sm" href="/painel/ajustes#editorias"><span className="lbl">Abrir ajustes</span></a>}>O push é enviado por editoria.</EmptyBox>;
  else {
    compose = (
      <form id="pform" noValidate onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <div className="field">
          <label htmlFor="p-edit">Editoria</label>
          <Select id="p-edit" value={category?.id ?? ''} describedBy="p-optin" options={categories.map((c) => ({ value: c.id, label: c.name }))} onChange={(v) => pick(v, '')} />
          <p className="hint" id="p-optin">{category ? `${number(category.audience)} leitores com ${category.name} ligada. Restam ${Math.max(0, left)} de ${overview.data?.dailyLimit} envios hoje.` : ''}</p>
        </div>
        <div className="field">
          <label htmlFor="p-art">Matéria que abre ao tocar</label>
          <Select id="p-art" value={articleId} options={[{ value: '', label: articles.length ? 'Abrir a capa do portal' : 'Nenhuma matéria no ar nesta editoria' }, ...articles.map((a) => ({ value: a.id, label: a.title }))]} onChange={(v) => pick(category?.id ?? '', v)} />
          {!live.loading && !articles.length && <p className="hint"><a href="/painel/editor/novo">Escrever matéria</a> para esta editoria.</p>}
        </div>
        <div className="field">
          <label htmlFor="p-title">Texto da notificação</label>
          <input className="input" id="p-title" maxLength={70} value={title} autoComplete="off" aria-describedby="p-count e-ptitle" aria-invalid={touched && invalid ? true : undefined} onChange={(e) => setTitle(e.target.value)} />
          <div className="hint"><span id="p-count" className="tab-num">{title.length}/70</span> · só quem ligou esta editoria no app recebe <InfoTip text="O app só pede permissão de notificação e deixa cada leitor escolher as editorias. O envio respeita um limite de três push por editoria por dia." label="Regras do push" /></div>
          <p className={`err${touched && invalid ? ' on' : ''}`} id="e-ptitle" role="alert">Escreva o texto da notificação (de 10 a 70 caracteres).</p>
        </div>
        <Button type="submit" loading={sending} disabled={left <= 0}>{left <= 0 ? 'Limite de hoje atingido' : 'Enviar notificação'}</Button>
      </form>
    );
  }

  let past;
  if (overview.loading) past = <LoadingBox label="Carregando envios" />;
  else if (!overview.data?.history.length) past = <EmptyBox title="Nenhum envio ainda">Os avisos enviados aparecem aqui com a data e o alcance.</EmptyBox>;
  else if (!history.length) past = <EmptyBox title="Nenhum envio encontrado">Nada no histórico combina com “{term}”.</EmptyBox>;
  else {
    past = (
      <table className="tbl">
        <thead><tr><th scope="col">Quando</th><th scope="col">Texto</th><th scope="col" className="num">Enviadas</th></tr></thead>
        <tbody>
          {history.map((h) => (
            <tr key={h.id}><td>{formatDate(h.sentAt, me.newsroom.locale, true)}<br /><span className="meta">{h.categoryName}</span></td><td>{h.title}</td><td className="num">{number(h.audience)}</td></tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <main id="main" className="wrap">
      <div className="page-title"><div><p className="kicker">Para quem instalou o aplicativo</p><h1 className="h-1">Notificações push</h1></div></div>
      <div className="tabs section-tabs" role="tablist" aria-label="Seções do push">
        {([['nova', 'Nova notificação'], ['envios', 'Envios recentes']] as const).map(([key, label]) => (
          <button key={key} type="button" role="tab" id={`tab-${key}`} aria-selected={tab === key} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      <div className="push-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'nova' ? (
          <>
            {compose}
            <h2 className="h-3 push-sub">Como vai aparecer</h2>
            <div className="lock">
              <div className="clock">9:41</div>
              <div className="notif" aria-live="polite">
                <div className="app"><span>{me.newsroom.name}</span><span>agora</span></div>
                <b>{title || 'Texto da notificação'}</b>
                <span>{category?.name ?? 'Editoria'} · toque para ler</span>
              </div>
            </div>
          </>
        ) : (
          <>
            <SearchBox id="h-search" label="Buscar nos envios" value={term} onChange={setTerm} placeholder="Buscar envio por texto ou editoria" />
            {past}
          </>
        )}
      </div>
    </main>
  );
}
