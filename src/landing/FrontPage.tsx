import { useRef, useState } from 'react';
import { Button } from '../ui/Button';
import { Odometer } from '../ui/Odometer';
import { flyStrip } from '../ui/motion';

interface Piece {
  slot: 'manchete' | 'c1' | 'c2';
  title: string;
  category: string;
}

const LABELS = { manchete: 'Manchete', c1: 'Coluna 1', c2: 'Coluna 2' } as const;
const START: Piece = { slot: 'manchete', title: 'Ponte do Rio Pardo reabre após 14 meses de obra e muda o trânsito do centro', category: 'Cidade' };
const NEXT: Piece[] = [
  { slot: 'c1', title: 'Câmara aprova orçamento de 2027 com reajuste menor para a saúde', category: 'Política' },
  { slot: 'c2', title: 'Time sub-17 vence o regional e garante vaga na final estadual', category: 'Esporte' },
];
const FIRST_COUNT = 14;

/** Capa de exemplo do hero: a tira sobe, encaixa no espaço livre e o odômetro da tiragem avança. */
export function FrontPage() {
  const sheet = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState<Piece[]>([START]);
  const [count, setCount] = useState(FIRST_COUNT);
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const next = NEXT.find((n) => !placed.some((p) => p.slot === n.slot));

  const advance = async (): Promise<void> => {
    if (busy) return;
    if (!next) {
      setPlaced([START]);
      setCount(FIRST_COUNT);
      setFresh(null);
      return;
    }
    setBusy(true);
    await flyStrip(sheet.current, sheet.current?.querySelector<HTMLElement>(`[data-slot="${next.slot}"]`) ?? null, next.title);
    setPlaced((p) => [...p, next]);
    setCount((n) => n + 1);
    setFresh(next.slot);
    setBusy(false);
  };

  const hint = next
    ? `${placed.length === 1 ? 'Dois espaços livres' : 'Um espaço livre'} na capa. Clique e veja a matéria encaixar.`
    : `Capa completa. A tiragem do dia está em ${count}.`;

  return (
    <>
      <div className="fp" ref={sheet}>
        <div className="fp-head"><b>Gazeta do Vale</b><span className="meta">Edição de exemplo</span></div>
        <div className="fp-slots">
          {(['manchete', 'c1', 'c2'] as const).map((slot) => {
            const piece = placed.find((p) => p.slot === slot);
            return (
              <div key={slot} className={`slot ${slot}${piece ? '' : ' empty-s'}${fresh === slot ? ' fresh' : ''}`} data-slot={slot}>
                <div className="sl-lab"><span>{LABELS[slot]}</span></div>
                {piece ? (
                  <>
                    <h3 className="sl-t" style={{ fontSize: slot === 'manchete' ? 28 : 17 }}>{piece.title}</h3>
                    <div className="sl-meta">{piece.category} · <span className="st st-live">No ar</span></div>
                  </>
                ) : <p>Espaço livre</p>}
              </div>
            );
          })}
        </div>
        <div className="fp-foot">
          <div className="tir"><span className="odo-wrap" style={{ fontSize: 38 }}><Odometer value={count} /></span><span className="l">Tiragem<br />do dia</span></div>
          <Button variant="secondary" small loading={busy} onClick={() => void advance()}>{next ? 'Publicar a próxima matéria' : 'Recomeçar'}</Button>
        </div>
      </div>
      <p className="meta" role="status">{hint}</p>
    </>
  );
}
