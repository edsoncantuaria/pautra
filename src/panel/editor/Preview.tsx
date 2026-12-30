import { forwardRef, type CSSProperties } from 'react';
import { readMinutes, wordsOf } from '../../lib/reading';
import { renderBody } from '../../lib/markup';
import { Avatar } from '../../ui/Avatar';
import { type Draft, coverUrl } from './draft';

interface Props {
  draft: Draft;
  categoryName: string;
  authorName: string;
  authorPhotoUrl?: string | null;
}

/** Prévia lado a lado: usa o mesmo `renderBody` e o mesmo cálculo de leitura do portal. */
export const Preview = forwardRef<HTMLElement, Props>(function Preview({ draft, categoryName, authorName, authorPhotoUrl }, ref) {
  const url = coverUrl(draft);
  const minutes = readMinutes(wordsOf(draft.body));
  const caption = [draft.photoCaption, draft.photoCredit && `Foto: ${draft.photoCredit}`].filter(Boolean).join(' · ');
  return (
    <aside className="ed-prev" aria-label="Prévia da matéria" ref={ref} tabIndex={0}>
      <div className="prev-label"><span className="kicker">Prévia no portal</span><span className="meta">{minutes} min de leitura</span></div>
      <article className="prev-card">
        <p className="kick-cat">{categoryName || 'Sem editoria'}</p>
        <h2 className="h-1">{draft.title || 'Título da matéria'}</h2>
        <p className="lede">{draft.dek || 'A linha fina aparece aqui.'}</p>
        <p className="meta byline-inline" style={{ margin: '8px 0 16px' }}>{authorName && <Avatar name={authorName} photoUrl={authorPhotoUrl} size={28} />}<span><b>{authorName || 'Sem autoria'}</b> · agora</span></p>
        {!url && <div className="ph ph-none" aria-hidden="true"><span>Sem foto de capa</span></div>}
        {url && (
          <figure className="prev-fig">
            <div className="ph" style={{ '--fx': `${draft.focalX}%`, '--fy': `${draft.focalY}%` } as CSSProperties}><img src={url} alt={draft.photoAlt || draft.photoCaption} /></div>
            {caption && <figcaption className="figcap">{caption}</figcaption>}
          </figure>
        )}
        <div className="prose" dangerouslySetInnerHTML={{ __html: renderBody(draft.body) || '<p class="muted">O texto aparece aqui enquanto você escreve.</p>' }} />
      </article>
    </aside>
  );
});
