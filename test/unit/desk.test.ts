import { describe, expect, it } from 'vitest';
import { advance, cancelSchedule, clockLabel, frontPage, initialDesk, pickSlot, publishNow, rssItems, schedule, takeDown } from '../../src/landing/desk';

describe('bancada da landing', () => {
  it('a primeira matéria publicada vira a manchete e entra no feed', () => {
    const desk = publishNow(initialDesk(), 'ponte');
    expect(frontPage(desk).manchete?.id).toBe('ponte');
    expect(rssItems(desk)).toHaveLength(1);
    expect(rssItems(desk)[0]).toContain('Ponte do Rio Pardo');
  });

  it('preenche manchete, coluna 1 e coluna 2 nessa ordem', () => {
    let desk = initialDesk();
    for (const id of ['ponte', 'orcamento', 'sub17']) desk = publishNow(desk, id);
    const front = frontPage(desk);
    expect([front.manchete?.id, front.c1?.id, front.c2?.id]).toEqual(['ponte', 'orcamento', 'sub17']);
  });

  it('com a capa cheia, a coluna mais antiga sai da capa mas a matéria continua no ar e no feed', () => {
    let desk = initialDesk();
    for (const id of ['ponte', 'orcamento', 'sub17']) desk = advance(publishNow(desk, id), 5);
    expect(pickSlot(desk.stories)).toBe('c1');
    desk = publishNow(desk, 'feira');
    const front = frontPage(desk);
    expect(front.c1?.id).toBe('feira');
    expect(front.c2?.id).toBe('sub17');
    expect(desk.stories.find((s) => s.id === 'orcamento')?.status).toBe('no-ar');
    expect(rssItems(desk)).toHaveLength(4);
  });

  it('agendar não publica antes da hora; avançar o relógio publica', () => {
    let desk = schedule(initialDesk(), 'ponte');
    expect(frontPage(desk).manchete).toBeNull();
    expect(rssItems(desk)).toHaveLength(0);
    desk = advance(desk, 30);
    expect(frontPage(desk).manchete).toBeNull();
    desk = advance(desk, 30);
    expect(frontPage(desk).manchete?.id).toBe('ponte');
    expect(rssItems(desk)[0]).toContain('09:30');
  });

  it('cancelar o agendamento devolve à pauta e nada vai ao ar', () => {
    let desk = cancelSchedule(schedule(initialDesk(), 'ponte'), 'ponte');
    desk = advance(desk, 120);
    expect(desk.stories.find((s) => s.id === 'ponte')?.status).toBe('pauta');
    expect(rssItems(desk)).toHaveLength(0);
  });

  it('retirar do ar libera a capa e some do feed', () => {
    const desk = takeDown(publishNow(initialDesk(), 'ponte'), 'ponte');
    expect(frontPage(desk).manchete).toBeNull();
    expect(rssItems(desk)).toHaveLength(0);
  });

  it('escapa XML no feed e formata o relógio', () => {
    const base = initialDesk();
    const desk = { ...base, stories: base.stories.map((s) => (s.id === 'ponte' ? { ...s, title: 'A & B <ao vivo>' } : s)) };
    expect(rssItems(publishNow(desk, 'ponte'))[0]).toContain('A &amp; B &lt;ao vivo&gt;');
    expect(clockLabel(8 * 60 + 5)).toBe('08:05');
  });
});
