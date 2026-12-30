import { useState } from 'react';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { Select } from '../../ui/Select';
import { QueueItem, type QueueActions } from './QueueItem';
import type { Article, ArticleStatus } from '../types';

type Tab = 'all' | ArticleStatus;

const TABS: [Tab, string][] = [['all', 'Todas as situações'], ['review', 'Em revisão'], ['draft', 'Rascunho'], ['scheduled', 'Agendada'], ['published', 'No ar']];
const ORDER: Record<ArticleStatus, number> = { review: 0, draft: 1, scheduled: 2, published: 3 };

interface Props {
  articles: Article[];
  occupied: Record<string, string | null>;
  loading: boolean;
  error: string | null;
  term: string;
  onTerm: (value: string) => void;
  onRetry: () => void;
  actions: QueueActions;
}

function Skeleton() {
  return (
    <>
      {[1, 2, 3, 4].map((n) => (
        <div className="skel" aria-hidden="true" key={n}><div className="sk w1" /><div className="sk w2" /><div className="sk w3" /></div>
      ))}
      <p className="sr">Carregando a fila…</p>
    </>
  );
}

export function Queue({ articles, occupied, loading, error, term, onTerm, onRetry, actions }: Props) {
  const [tab, setTab] = useState<Tab>('all');
  const [category, setCategory] = useState('');
  const categories = [...new Set(articles.flatMap((a) => (a.categoryName ? [a.categoryName] : [])))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const rows = articles
    .filter((a) => (tab === 'all' || a.status === tab) && (!category || a.categoryName === category))
    .sort((a, b) => ORDER[a.status] - ORDER[b.status]);

  let body;
  if (loading) body = <Skeleton />;
  else if (error) {
    body = (
      <div className="errbox" role="alert">
        <h3>Não foi possível carregar a fila</h3>
        <p>{error} Nada foi perdido: as matérias continuam salvas.</p>
        <Button variant="secondary" small onClick={onRetry}>Tentar novamente</Button>
      </div>
    );
  } else if (!rows.length) {
    body = (
      <div className="empty">
        <h3>{term || articles.length ? 'Nenhuma matéria encontrada' : 'A fila está vazia'}</h3>
        <p>{term ? `Nada na fila combina com “${term}”.` : articles.length ? 'Nada combina com os filtros escolhidos.' : 'Escreva a primeira matéria para ela aparecer aqui.'}</p>
        {term ? <Button variant="secondary" small onClick={() => onTerm('')}>Limpar busca</Button> : !articles.length && <a className="btn sec sm" href="/painel/editor/novo"><span className="lbl">Nova matéria</span></a>}
      </div>
    );
  } else body = <div className="q-list">{rows.map((a) => <QueueItem key={a.id} article={a} occupied={occupied} actions={actions} />)}</div>;

  return (
    <section className="queue" aria-labelledby="q-h">
      <h2 className="sr" id="q-h">Fila de matérias</h2>
      <div className="queue-tools">
        <div className="search-field">
          <label className="sr" htmlFor="q-search">Buscar na fila</label>
          <Icon name="search" />
          <input className="input" id="q-search" type="search" placeholder="Buscar por título, autor ou editoria" autoComplete="off" value={term} onChange={(e) => onTerm(e.target.value)} />
        </div>
        <div className="q-filters">
          <div>
            <label className="sr" htmlFor="q-status">Filtrar por situação</label>
            <Select id="q-status" value={tab} onChange={(v) => setTab(v as Tab)} options={TABS.map(([value, label]) => ({ value, label }))} />
          </div>
          <div>
            <label className="sr" htmlFor="q-category">Filtrar por editoria</label>
            <Select id="q-category" value={category} onChange={setCategory} options={[{ value: '', label: 'Todas as editorias' }, ...categories.map((c) => ({ value: c, label: c }))]} />
          </div>
        </div>
      </div>
      <div aria-live="polite">{body}</div>
    </section>
  );
}
