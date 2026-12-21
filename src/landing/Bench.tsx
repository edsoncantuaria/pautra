import { CalendarClock, CircleSlash, Clock3, Radio, Send } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../ui/Button';
import {
  type Desk,
  SLOTS,
  SLOT_LABEL,
  STEP,
  type Story,
  advance,
  cancelSchedule,
  clockLabel,
  frontPage,
  initialDesk,
  publishNow,
  rssItems,
  schedule,
  takeDown,
} from './desk';

const STATUS_LABEL = { pauta: 'Na pauta', agendada: 'Agendada', 'no-ar': 'No ar' } as const;

function Row({ story, onChange }: { story: Story; onChange: (next: (desk: Desk) => Desk, say: string) => void }) {
  const label = story.title.length > 46 ? `${story.title.slice(0, 44)}…` : story.title;
  return (
    <li className={`bn-row is-${story.status}`}>
      <p className="bn-title">{story.title}</p>
      <p className="bn-meta">
        <span className={`st st-${story.status === 'no-ar' ? 'live' : story.status === 'agendada' ? 'sched' : 'draft'}`}>{STATUS_LABEL[story.status]}</span>
        <span>{story.category}</span>
        {story.at !== null && <span className="tab-num">às {clockLabel(story.at)}</span>}
      </p>
      <div className="bn-acts">
        {story.status === 'pauta' && (
          <>
            <Button small onClick={() => onChange((d) => publishNow(d, story.id), `${label} entrou na capa e no feed.`)}>
              <Send size={14} aria-hidden="true" /> Publicar agora
            </Button>
            <Button small variant="secondary" onClick={() => onChange((d) => schedule(d, story.id), `${label} agendada para uma hora à frente.`)}>
              <CalendarClock size={14} aria-hidden="true" /> Agendar +1 h
            </Button>
          </>
        )}
        {story.status === 'agendada' && (
          <Button small variant="secondary" onClick={() => onChange((d) => cancelSchedule(d, story.id), `Agendamento de ${label} cancelado.`)}>
            <CircleSlash size={14} aria-hidden="true" /> Cancelar agendamento
          </Button>
        )}
        {story.status === 'no-ar' && (
          <Button small variant="secondary" onClick={() => onChange((d) => takeDown(d, story.id), `${label} saiu do ar e voltou à pauta.`)}>
            Retirar do ar
          </Button>
        )}
      </div>
    </li>
  );
}

/** Bancada de exemplo: pauta, capa e feed RSS reagem à mesma regra do produto (`desk.ts`). */
export function Bench() {
  const [desk, setDesk] = useState<Desk>(initialDesk);
  const [said, setSaid] = useState('Nada publicado ainda. Escolha uma matéria da pauta.');
  const front = frontPage(desk);
  const items = rssItems(desk);
  const apply = (next: (d: Desk) => Desk, say: string): void => {
    setDesk(next);
    setSaid(say);
  };

  return (
    <div className="bench" role="group" aria-label="Bancada de exemplo: pauta, capa e feed">
      <div className="bn-head">
        <p className="bn-tag">Gazeta do Vale · dados de exemplo</p>
        <div className="bn-clock">
          <Clock3 size={16} aria-hidden="true" />
          <span className="tab-num" aria-label={`Relógio da redação: ${clockLabel(desk.clock)}`}>{clockLabel(desk.clock)}</span>
          <Button small variant="secondary" onClick={() => apply((d) => advance(d), 'Relógio avançou uma hora; o que estava agendado foi ao ar.')}>
            Avançar {STEP / 60} h
          </Button>
        </div>
      </div>
      <div className="bn-grid">
        <section className="bn-col" aria-labelledby="bn-pauta">
          <h3 id="bn-pauta" className="bn-h">Pauta</h3>
          <ul className="bn-list">
            {desk.stories.map((s) => (
              <Row key={s.id} story={s} onChange={apply} />
            ))}
          </ul>
        </section>
        <section className="bn-col" aria-labelledby="bn-capa">
          <h3 id="bn-capa" className="bn-h">Capa</h3>
          <div className="bn-front">
            {SLOTS.map((slot) => {
              const story = front[slot];
              return (
                <div key={slot} className={`bn-slot s-${slot}${story ? '' : ' is-empty'}`}>
                  <span className="bn-slot-l">{SLOT_LABEL[slot]}</span>
                  {story ? (
                    <p key={`${story.id}-${story.liveAt}`} className="bn-slot-t pop-in">{story.title}</p>
                  ) : (
                    <p className="bn-slot-e">Espaço livre</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
        <section className="bn-col" aria-labelledby="bn-rss">
          <h3 id="bn-rss" className="bn-h"><Radio size={14} aria-hidden="true" /> Feed RSS</h3>
          <pre className="bn-rss" aria-label="Itens do feed RSS">
            {items.length ? items.map((line) => <code key={line} className="feed-in">{line}</code>) : <code className="bn-slot-e">&lt;channel&gt; sem itens</code>}
          </pre>
        </section>
      </div>
      <p className="bn-say" role="status">{said}</p>
    </div>
  );
}
