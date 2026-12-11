import { useEffect, useRef, useState } from 'react';
import { Button } from '../../ui/Button';
import { QueueItem, type QueueActions } from './QueueItem';
import type { Article, ArticleStatus } from '../types';

type Tab = 'all' | ArticleStatus;

const TABS: [Tab, string][] = [['all', 'Todas'], ['review', 'Revisão'], ['draft', 'Rascunho'], ['scheduled', 'Agendada'], ['published', 'No ar']];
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
  const [edges, setEdges] = useState({ left: false, right: false });
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const measure = (): void => setEdges({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    addEventListener('resize', measure);
    return () => {
      el.removeEventListener('scroll', measure);
      removeEventListener('resize', measure);
    };
  }, [articles]);

  const count = (t: Tab): number => (t === 'all' ? articles.length : articles.filter((a) => a.status === t).length);
  const rows = articles.filter((a) => tab === 'all' || a.status === tab).sort((a, b) => ORDER[a.status] - ORDER[b.status]);

  let body;
  if (loading) body = <Skeleton />;
  else if (error) {
    body = (
      <div className="errbox" role="alert">
        <h3>Não consegui carregar a fila</h3>
        <p>{error} Nada foi perdido: as matérias continuam salvas.</p>
        <Button variant="secondary" small onClick={onRetry}>Tentar de novo</Button>
      </div>
    );
  } else if (!rows.length) {
    body = (
      <div className="empty">
        <h3>{term || articles.length ? 'Nenhuma matéria encontrada' : 'A fila está vazia'}</h3>
        <p>{term ? `Nada na fila combina com “${term}”.` : articles.length ? 'Não há matérias nesta situação.' : 'Escreva a primeira matéria para ela aparecer aqui.'}</p>
        {term ? <Button variant="secondary" small onClick={() => onTerm('')}>Limpar busca</Button> : !articles.length && <a className="btn sm" href="/painel/editor/novo"><span className="lbl">Nova matéria</span></a>}
      </div>
    );
  } else body = <div className="fadein">{rows.map((a) => <QueueItem key={a.id} article={a} occupied={occupied} actions={actions} />)}</div>;

  return (
    <section className="queue" aria-labelledby="q-h">
      <h2 className="h-3 q-h" id="q-h" style={{ marginBottom: 12 }}>Fila de matérias</h2>
      <div className="queue-tools">
        <div className="field" style={{ margin: 0 }}>
          <label className="sr" htmlFor="q-search">Buscar na fila</label>
          <input className="input" id="q-search" type="search" placeholder="Buscar por título, autor ou editoria" autoComplete="off" value={term} onChange={(e) => onTerm(e.target.value)} />
        </div>
        <div className={`chips${edges.right ? ' more-r' : ''}${edges.left ? ' more-l' : ''}`} id="chips">
          <div className="tabs" id="q-tabs" role="group" aria-label="Filtrar por situação" ref={strip}>
            {TABS.map(([key, label]) => (
              <button type="button" key={key} aria-pressed={tab === key} aria-selected={tab === key || undefined} onClick={() => setTab(key)}>
                {label} <span className="n">{count(key)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div aria-live="polite">{body}</div>
    </section>
  );
}
