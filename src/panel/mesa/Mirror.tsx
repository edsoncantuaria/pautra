import type { DragEvent } from 'react';
import { Icon } from '../../ui/Icon';
import { Menu, type MenuItem } from '../../ui/Menu';
import { InfoTip } from '../../ui/InfoTip';
import { StatusTag } from '../../ui/StatusTag';
import { Avatar } from '../../ui/Avatar';
import { type Article, type MirrorSlot, SLOT_LABELS } from '../types';

interface Props {
  slots: MirrorSlot[];
  candidates: Article[];
  fresh: string | null;
  cacheFresh: boolean;
  portalHref: string;
  sheet: React.RefObject<HTMLDivElement | null>;
  canPublish: boolean;
  onPlace: (article: Article, slot: string) => void;
  onUncover: (slot: string) => void;
  onUnpublish: (article: Article) => void;
  onDropId: (id: string, slot: string) => void;
}

type SlotProps = Omit<Props, 'sheet'>;

function FilledSlot({ item, p }: { item: MirrorSlot & { article: Article }; p: SlotProps }) {
  const { article, slot } = item;
  const items: MenuItem[] = [{ label: 'Abrir no editor', href: `/painel/editor/${article.id}` }];
  if (p.canPublish) items.push({ label: 'Tirar da capa', onSelect: () => p.onUncover(slot) }, { sep: true }, { label: 'Retirar do ar…', danger: true, onSelect: () => p.onUnpublish(article) });
  const withPhoto = slot === 'manchete' || slot === 'd1' || slot === 'd2';
  return (
    <>
      <div className="sl-lab"><span>{SLOT_LABELS[slot]}</span><Menu items={items} label={`Ações do espaço ${SLOT_LABELS[slot]}`} /></div>
      <div className="sl-st"><StatusTag status="published" /></div>
      {withPhoto && (
        <div className="sl-photo">
          {article.photo ? (
            <div className="ph" style={{ '--fx': `${article.photo.focalX}%`, '--fy': `${article.photo.focalY}%` } as React.CSSProperties}>
              <img src={article.photo.url} alt={article.photo.alt || article.photo.caption} loading="lazy" decoding="async" />
            </div>
          ) : (
            <div className="ph ph-none" aria-hidden="true"><span>Sem foto</span></div>
          )}
        </div>
      )}
      <h3 className="sl-t">{article.title}</h3>
      {slot === 'manchete' && <p className="lede">{article.dek}</p>}
      <div className="sl-meta byline-inline"><Avatar name={article.authorName} photoUrl={article.authorPhotoUrl} size={22} /><span>{article.categoryName} · {article.authorName}</span></div>
    </>
  );
}

function EmptySlot({ slot, p }: { slot: string; p: SlotProps }) {
  const items: MenuItem[] = [{ head: `Encaixar matéria em ${SLOT_LABELS[slot]}` }];
  if (p.candidates.length) p.candidates.slice(0, 8).forEach((a) => items.push({ label: a.title, onSelect: () => p.onPlace(a, slot) }));
  else items.push({ head: 'Nenhuma matéria disponível' });
  return (
    <>
      <div className="sl-lab"><span>{SLOT_LABELS[slot]}</span></div>
      <p>Espaço livre. Use “Encaixar…” ou arraste uma matéria da fila.</p>
      {p.canPublish && <Menu items={items} label={`Encaixar uma matéria em ${SLOT_LABELS[slot]}`} trigger={{ text: 'Encaixar…', className: 'btn sec sm' }} />}
    </>
  );
}

export function Mirror({ sheet, ...p }: Props) {
  const over = (e: DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    e.currentTarget.classList.add('over');
  };
  return (
    <section className="mirror" aria-labelledby="m-h">
      <div className="mirror-sheet" ref={sheet}>
        <div className="mirror-head">
          <b id="m-h">Espelho da home</b>
          <span className="meta">
            Portal e app leem este espelho{' '}
            <InfoTip text="Ao encaixar uma matéria, o cache de borda da home e da editoria é limpo: a leitura seguinte já vem do D1 com a edição nova." label="Como o espelho chega ao leitor" />
          </span>
        </div>
        <div className="mirror-live">
          <a className="btn sec sm" href={p.portalHref} target="_blank" rel="noopener"><span className="lbl">Abrir portal publicado <Icon name="box-arrow-up-right" /><span className="sr"> (nova aba)</span></span></a>
          <p className={`cache${p.cacheFresh ? ' fresh' : ''}`} role="status">
            <i className="dot" aria-hidden="true" />
            <span>{p.cacheFresh ? 'Cache da home limpo agora: a próxima leitura vem do D1' : 'Cache da home em dia'}</span>
          </p>
        </div>
        <div className="grid-esp">
          {p.slots.map((item) => (
            <div key={item.slot} data-slot={item.slot} className={`slot ${item.slot}${item.article ? '' : ' empty-s'}${p.fresh === item.slot ? ' fresh' : ''}`}
              onDragOver={over}
              onDragLeave={(e) => e.currentTarget.classList.remove('over')}
              onDrop={(e) => {
                e.preventDefault();
                e.currentTarget.classList.remove('over');
                e.currentTarget.closest('.mesa')?.classList.remove('dragging');
                p.onDropId(e.dataTransfer.getData('text/plain'), item.slot);
              }}
            >
              {item.article ? <FilledSlot item={item as MirrorSlot & { article: Article }} p={p} /> : <EmptySlot slot={item.slot} p={p} />}
            </div>
          ))}
        </div>
      </div>
      <p className="mirror-note">
        <span className="dnd">Arraste uma matéria pela alça <Icon name="grip-vertical" /> até um espaço, ou use</span>
        <span className="dnd-t">Use</span> <b>Publicar em…</b> / <b>Encaixar…</b>, que funcionam pelo teclado e pelo toque.
      </p>
    </section>
  );
}
