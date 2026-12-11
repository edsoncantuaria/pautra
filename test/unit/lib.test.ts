import { describe, expect, it } from 'vitest';
import { composeFront } from '../../src/lib/front';
import { highlight } from '../../src/lib/highlight';
import { escapeHtml, renderBody } from '../../src/lib/markup';
import { readMinutes, wordsOf } from '../../src/lib/reading';
import { fold, slugify } from '../../src/lib/slug';
import { parseLocalInput, toLocalInput } from '../../src/lib/time';
import { articleInput, missingToPublish } from '../../src/lib/validation';

describe('tempo de leitura', () => {
  it('conta palavras sem a marcação e arredonda para cima com mínimo de 1', () => {
    expect(wordsOf('### Título\n\n> citação **forte** com [link](https://a.b)')).toBe(5);
    expect(readMinutes(0)).toBe(1);
    expect(readMinutes(200)).toBe(1);
    expect(readMinutes(201)).toBe(2);
    expect(readMinutes(450)).toBe(3);
  });
});

describe('marcação do texto', () => {
  it('escapa HTML antes de aplicar a marcação', () => {
    expect(escapeHtml('<b>"x"</b>')).toBe('&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
    const html = renderBody('<script>alert(1)</script>\n\n**ok**');
    expect(html).not.toContain('<script>');
    expect(html).toContain('<strong>ok</strong>');
  });
  it('só aceita links http(s)', () => {
    expect(renderBody('[x](javascript:alert(1))')).not.toContain('href="javascript');
    expect(renderBody('[x](https://a.org)')).toContain('href="https://a.org"');
  });
  it('gera intertítulo, citação e lista', () => {
    const html = renderBody('### Parte\n\n> fala\n\n- um\n- dois');
    expect(html).toContain('<h3');
    expect(html).toContain('<blockquote');
    expect(html).toContain('<li>um</li>');
  });
});

describe('texto e endereço', () => {
  it('tira acentos e gera slug estável', () => {
    expect(fold('Ação Câmara')).toBe('acao camara');
    expect(slugify('Ponte do Rio Pardo reabre!')).toBe('ponte-do-rio-pardo-reabre');
    expect(slugify('x'.repeat(200), 20).length).toBeLessThanOrEqual(20);
  });
  it('destaca a busca sem acento e escapa o resto', () => {
    expect(highlight('Câmara aprova <orçamento>', 'camara')).toBe('<mark>Câmara</mark> aprova &lt;orçamento&gt;');
    expect(highlight('a < b', 'a')).toBe('a &lt; b');
  });
});

describe('horário de Brasília', () => {
  it('ida e volta do campo datetime-local', () => {
    const ms = parseLocalInput('2026-12-12T07:30');
    expect(ms).toBe(Date.UTC(2026, 11, 12, 10, 30));
    expect(toLocalInput(ms ?? 0)).toBe('2026-12-12T07:30');
    expect(parseLocalInput('amanhã')).toBeNull();
  });
});

describe('capa', () => {
  const mk = (id: string) => ({ id });
  it('sem espelho usa as mais recentes', () => {
    const front = composeFront({}, [mk('a'), mk('b'), mk('c'), mk('d')]);
    expect(front.lead?.id).toBe('a');
    expect(front.highlights.map((h) => h.id)).toEqual(['b', 'c']);
    expect(front.columns.map((h) => h.id)).toEqual(['d']);
  });
  it('com espelho respeita os espaços e tira os colocados da lista', () => {
    const front = composeFront({ manchete: mk('b'), c1: mk('a') }, [mk('a'), mk('b'), mk('c')]);
    expect(front.lead?.id).toBe('b');
    expect(front.columns.map((h) => h.id)).toEqual(['a']);
    expect(front.rest.map((h) => h.id)).toEqual(['c']);
  });
});

describe('validação compartilhada', () => {
  it('exige título de 8 caracteres e aponta o que falta para publicar', () => {
    expect(articleInput.safeParse({ title: 'curto' }).success).toBe(false);
    expect(missingToPublish({ categoryId: null, dek: '', title: 'Um título válido', body: '' })).toEqual(['editoria', 'linha fina', 'texto']);
  });
});
