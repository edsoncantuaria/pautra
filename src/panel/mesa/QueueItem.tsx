import { Icon } from '../../ui/Icon';
import { Menu, type MenuItem } from '../../ui/Menu';
import { StatusTag } from '../../ui/StatusTag';
import { Avatar } from '../../ui/Avatar';
import { type Article, SLOT_LABELS } from '../types';

export interface QueueActions {
  canPublish: boolean;
  onPlace: (article: Article, slot: string) => void;
  onUnpublish: (article: Article) => void;
  onDelete: (article: Article) => void;
}

export const missingOf = (a: Article): string[] => [!a.categoryId && 'editoria', !a.dek.trim() && 'linha fina'].filter((x): x is string => Boolean(x));

const fmtWhen = (ms: number): string =>
  new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).format(ms);

function slotMenu(article: Article, occupied: Record<string, string | null>, onPlace: QueueActions['onPlace']): MenuItem[] {
  const items: MenuItem[] = [{ head: article.status === 'published' ? 'Encaixar em' : 'Publicar em' }];
  for (const [slot, label] of Object.entries(SLOT_LABELS)) {
    const occupant = occupied[slot];
    items.push({ label, hint: occupant === article.id ? 'aqui agora' : occupant ? 'substitui' : 'livre', onSelect: () => onPlace(article, slot) });
  }
  return items;
}

export function QueueItem({ article, occupied, actions }: { article: Article; occupied: Record<string, string | null>; actions: QueueActions }) {
  const live = article.status === 'published';
  const missing = live ? [] : missingOf(article);
  const blocked = missing.length > 0;
  const solo = live && Boolean(article.slot);
  const editorHref = `/painel/editor/${article.id}`;
  const menu: MenuItem[] = [{ label: 'Abrir no editor', href: editorHref }];
  if (article.status === 'scheduled') menu.push({ label: 'Ver na agenda', href: '/painel/agenda' });
  if (actions.canPublish) {
    menu.push({ sep: true });
    menu.push(live ? { label: 'Retirar do ar…', danger: true, onSelect: () => actions.onUnpublish(article) } : { label: 'Apagar matéria…', danger: true, onSelect: () => actions.onDelete(article) });
  }
  const verb = live ? (article.slot ? 'Mudar de espaço' : 'Encaixar em') : 'Publicar em';
  const draggable = actions.canPublish && !blocked && article.status !== 'scheduled';

  return (
    <article className={`q-item${solo ? ' solo' : ''}`} draggable={draggable} data-id={article.id}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', article.id);
        e.dataTransfer.effectAllowed = 'move';
        e.currentTarget.classList.add('drag');
        e.currentTarget.closest('.mesa')?.classList.add('dragging');
      }}
      onDragEnd={(e) => {
        e.currentTarget.classList.remove('drag');
        e.currentTarget.closest('.mesa')?.classList.remove('dragging');
      }}
    >
      {draggable && <Icon name="grip-vertical" className="grip" />}
      <h3 className="q-title"><a href={editorHref}>{article.title}</a></h3>
      <Menu items={menu} label={`Ações de “${article.title}”`} />
      <div className="q-meta">
        <StatusTag status={article.status} />
        <span>{article.categoryName ?? 'Sem editoria'}</span>
        <span className="q-au byline-inline">{article.authorName && <Avatar name={article.authorName} photoUrl={article.authorPhotoUrl} size={22} />}<span>{article.authorName || 'Sem autoria'}</span></span>
        {blocked && <span className="miss">Falta {missing.join(' e ')}</span>}
        {article.scheduledAt && <span>{fmtWhen(article.scheduledAt)}</span>}
        {article.slot && <span><b>Capa: {SLOT_LABELS[article.slot]}</b></span>}
      </div>
      {!solo && actions.canPublish && article.status !== 'scheduled' && (
        <div className="q-act">
          {blocked ? (
            <a className="btn sec alert sm q-pub fixbtn" href={`${editorHref}?foco=${missing[0] === 'editoria' ? 'editoria' : 'dek'}`} aria-label={`Completar ${missing.join(' e ')} no editor: ${article.title}`}>
              <span className="lbl">Completar</span>
            </a>
          ) : (
            <Menu items={slotMenu(article, occupied, actions.onPlace)} label={`${verb} (${article.title})`} trigger={{ text: verb, className: 'btn sec sm q-pub', chevron: true }} />
          )}
        </div>
      )}
    </article>
  );
}
