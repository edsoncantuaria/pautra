import { useMemo, useState } from 'react';
import { fold } from '../../lib/slug';
import { useConfirm } from '../../ui/Dialogs';
import { Icon } from '../../ui/Icon';
import { Menu } from '../../ui/Menu';
import { useToast } from '../../ui/Toasts';
import { api } from '../api';
import { EmptyBox, ErrorBox, LoadingBox, SearchBox, useLoad } from '../common';
import type { Article } from '../types';

const dayKey = (ms: number): string => new Date(ms - 3 * 3600_000).toISOString().slice(0, 10);
const dayParts = (ms: number) => ({
  weekday: new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'America/Sao_Paulo' }).format(ms),
  day: new Intl.DateTimeFormat('pt-BR', { day: 'numeric', timeZone: 'America/Sao_Paulo' }).format(ms),
  month: new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'America/Sao_Paulo' }).format(ms),
});
const hour = (ms: number): string => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).format(ms);

const fetchScheduled = (signal: AbortSignal): Promise<Article[]> =>
  api.get<{ items: Article[] }>('/articles', signal).then((r) => r.items.filter((a) => a.status === 'scheduled' && a.scheduledAt));

export function Agenda() {
  const notify = useToast();
  const confirm = useConfirm();
  const [term, setTerm] = useState('');
  const queue = useLoad(fetchScheduled);
  const [today] = useState(() => dayKey(Date.now()));

  const days = useMemo(() => {
    const q = fold(term);
    const items = (queue.data ?? []).filter((a) => !q || fold(`${a.title} ${a.categoryName ?? ''}`).includes(q)).sort((a, b) => (a.scheduledAt ?? 0) - (b.scheduledAt ?? 0));
    const groups = new Map<string, Article[]>();
    for (const a of items) groups.set(dayKey(a.scheduledAt ?? 0), [...(groups.get(dayKey(a.scheduledAt ?? 0)) ?? []), a]);
    return { items, groups: [...groups.entries()] };
  }, [queue.data, term]);

  const cancel = async (a: Article): Promise<void> => {
    const ok = await confirm({ title: 'Cancelar o agendamento?', danger: true, ok: 'Cancelar agendamento', cancel: 'Manter agendada', body: <p><b>{a.title}</b> não será publicada no horário marcado e volta para a fila como rascunho. O texto é mantido.</p> });
    if (!ok) return;
    try {
      await api.post(`/articles/${a.id}/status`, { status: 'draft' });
      await queue.reload();
      notify('Agendamento cancelado. A matéria voltou para rascunho.');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Não foi possível cancelar.', true);
    }
  };

  let body;
  if (queue.loading) body = <LoadingBox label="Carregando a agenda" />;
  else if (queue.error) body = <ErrorBox title="Não foi possível carregar a agenda" message={queue.error} onRetry={() => void queue.reload()} />;
  else if (!queue.data?.length) body = <EmptyBox title="Nada agendado" action={<a className="btn sec sm" href="/painel/editor/novo?quando=agendar"><span className="lbl">Escrever matéria</span></a>}>Agende uma matéria no editor, em “Quando vai ao ar”, e ela aparece aqui.</EmptyBox>;
  else if (!days.items.length) body = <EmptyBox title={`Nada agendado para “${term}”`} action={<button className="btn sec sm" type="button" onClick={() => setTerm('')}><span className="lbl">Limpar busca</span></button>}>Tente outra palavra ou limpe a busca para ver todos os dias.</EmptyBox>;
  else {
    body = (
      <>
        <div className="agenda" style={{ gridTemplateColumns: `repeat(${Math.min(days.groups.length, 5)},minmax(0,1fr))` }}>
          {days.groups.map(([key, items]) => {
            const p = dayParts(items[0]?.scheduledAt ?? 0);
            return (
              <section key={key} className={`day${key === today ? ' today' : ''}`} aria-label={`${p.weekday}, ${p.day} de ${p.month}`}>
                <h3>{p.weekday}{key === today ? ' · hoje' : ''}</h3>
                <div className="dn">{p.day}</div>
                {items.map((a) => (
                  <article className="ag-item" key={a.id}>
                    <div className="time">{hour(a.scheduledAt ?? 0)}</div>
                    <div className="t">{a.title}</div>
                    <div className="meta">{a.categoryName ?? 'Sem editoria'}</div>
                    <Menu label={`Ações de “${a.title}”`} items={[
                      { label: 'Abrir no editor', href: `/painel/editor/${a.id}` },
                      { label: 'Remarcar', href: `/painel/editor/${a.id}?foco=quando` },
                      { label: 'Publicar agora', href: `/painel?publicar=${a.id}` },
                      { sep: true },
                      { label: 'Cancelar agendamento…', danger: true, onSelect: () => void cancel(a) },
                    ]} />
                  </article>
                ))}
              </section>
            );
          })}
        </div>
        <p className="meta" style={{ marginTop: 16 }}>{days.items.length} matéria{days.items.length === 1 ? '' : 's'} na fila de agendamento. Horário de Brasília.</p>
      </>
    );
  }

  return (
    <main id="main" className="wrap">
      <div className="page-title">
        <div><p className="kicker">Matérias com hora marcada</p><h1 className="h-1">Agenda de publicações</h1></div>
        <div className="page-actions">
          <SearchBox id="a-search" label="Buscar na agenda" value={term} onChange={setTerm} placeholder="Buscar matéria agendada" />
          <a className="btn" href="/painel/editor/novo?quando=agendar"><Icon name="calendar3" /><span className="lbl">Agendar</span></a>
        </div>
      </div>
      {body}
    </main>
  );
}
