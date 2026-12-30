import { useState } from 'react';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { useLeaving } from '../ui/useLeaving';
import {
  type Desk,
  type Slot,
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
              <Icon name="send" /> Publicar agora
            </Button>
            <Button small variant="secondary" onClick={() => onChange((d) => schedule(d, story.id), `${label} agendada para uma hora à frente.`)}>
              <Icon name="calendar3" /> Agendar +1 h
            </Button>
          </>
        )}
        {story.status === 'agendada' && (
          <Button small variant="secondary" onClick={() => onChange((d) => cancelSchedule(d, story.id), `Agendamento de ${label} cancelado.`)}>
            <Icon name="x-circle" /> Cancelar agendamento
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

const AN1_EXIT_MS = 160;
const enter = (leaving: boolean, moved: boolean): string => (leaving ? ' bn-out' : moved ? ' bn-in' : '');

function FrontSlot({ slot, story }: { slot: Slot; story: Story | null }) {
  const shown = useLeaving(story ? [story] : [], (s) => `${s.id}-${s.liveAt}`, AN1_EXIT_MS);
  return (
    <div className={`bn-slot s-${slot}${story ? '' : ' is-empty'}`}>
      <span className="bn-slot-l">{SLOT_LABEL[slot]}</span>
      <div className="bn-stack">
        {shown.map(({ item, key, leaving }) => (
          <p key={key} className={`bn-slot-t${enter(leaving, true)}`} aria-hidden={leaving || undefined}>{item.title}</p>
        ))}
        {!shown.length && <p className="bn-slot-e">Espaço livre</p>}
      </div>
    </div>
  );
}

function Feed({ lines }: { lines: string[] }) {
  const shown = useLeaving(lines, (line) => line, AN1_EXIT_MS);
  return (
    <pre className="bn-rss" aria-label="Itens do feed RSS" tabIndex={0}>
      {shown.map(({ item, key, leaving }) => (
        <code key={key} className={enter(leaving, true).trim()} aria-hidden={leaving || undefined}>{item}</code>
      ))}
      {!shown.length && <code className="bn-slot-e">&lt;channel&gt; sem itens</code>}
    </pre>
  );
}

/** Bancada de exemplo: pauta, capa e feed RSS reagem à mesma regra do produto (`desk.ts`). */
export function Bench() {
  const [desk, setDesk] = useState<Desk>(initialDesk);
  const [said, setSaid] = useState('Nada publicado ainda. Escolha uma matéria da pauta.');
  const front = frontPage(desk);
  const apply = (next: (d: Desk) => Desk, say: string): void => {
    setDesk(next);
    setSaid(say);
  };

  return (
    <div className="bench" role="group" aria-label="Bancada de exemplo: pauta, capa e feed">
      <div className="bn-head">
        <p className="bn-tag">Exemplo ilustrativo · Gazeta do Vale</p>
        <div className="bn-clock">
          <Icon name="clock" />
          <span className="tab-num" role="timer" aria-label={`Relógio da redação: ${clockLabel(desk.clock)}`}>{clockLabel(desk.clock)}</span>
          <Button small variant="secondary" onClick={() => apply((d) => advance(d), 'Relógio avançou uma hora; o que estava agendado foi ao ar.')}>
            Avançar {STEP / 60} h
          </Button>
        </div>
      </div>
      <div className="bn-grid">
        <section className="bn-col" aria-labelledby="bn-pauta">
          <h3 id="bn-pauta" className="bn-h">Pauta</h3>
          <ul>
            {desk.stories.map((s) => (
              <Row key={s.id} story={s} onChange={apply} />
            ))}
          </ul>
        </section>
        <section className="bn-col" aria-labelledby="bn-capa">
          <h3 id="bn-capa" className="bn-h">Capa</h3>
          <div className="bn-front">
            {SLOTS.map((slot) => (
              <FrontSlot key={slot} slot={slot} story={front[slot]} />
            ))}
          </div>
        </section>
        <section className="bn-col" aria-labelledby="bn-rss">
          <h3 id="bn-rss" className="bn-h"><Icon name="rss" /> Feed RSS</h3>
          <Feed lines={rssItems(desk)} />
        </section>
      </div>
      <p className="bn-say" role="status">{said}</p>
    </div>
  );
}
