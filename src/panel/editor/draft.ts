import { photoUrl } from '../../lib/photo';
import { articleInput, fieldErrors, missingToPublish } from '../../lib/validation';
import type { Article } from '../types';

/** O que o formulário do editor guarda; `''` em editoria e autoria significa "não escolhida". */
export interface Draft {
  title: string;
  dek: string;
  body: string;
  categoryId: string;
  authorId: string;
  photoKey: string | null;
  photoAlt: string;
  photoCaption: string;
  photoCredit: string;
  focalX: number;
  focalY: number;
}

export const emptyDraft = (authorId: string): Draft => ({
  title: '', dek: '', body: '', categoryId: '', authorId, photoKey: null, photoAlt: '', photoCaption: '', photoCredit: '', focalX: 50, focalY: 50,
});

export function fromArticle(a: Article): Draft {
  return {
    title: a.title, dek: a.dek, body: a.body ?? '', categoryId: a.categoryId ?? '', authorId: a.authorId ?? '',
    photoKey: a.photo?.key ?? null, photoAlt: a.photo?.alt ?? '', photoCaption: a.photo?.caption ?? '', photoCredit: a.photo?.credit ?? '',
    focalX: a.photo?.focalX ?? 50, focalY: a.photo?.focalY ?? 50,
  };
}

export const toPayload = (d: Draft) => ({
  ...d,
  categoryId: d.categoryId || null,
  authorId: d.authorId || null,
});

export const coverUrl = (d: Draft): string | null => photoUrl(d.photoKey);

export const sameDraft = (a: Draft, b: Draft): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Erros por campo com as mesmas regras do servidor. */
export const draftErrors = (d: Draft): Record<string, string> => {
  const parsed = articleInput.safeParse(toPayload(d));
  return parsed.success ? {} : fieldErrors(parsed.error);
};

const REQUIRED_MESSAGES: Record<string, [string, string]> = {
  editoria: ['categoryId', 'Escolha a editoria: ela define a seção e o público do push.'],
  'linha fina': ['dek', 'Escreva a linha fina: ela aparece na capa e nos resultados da busca.'],
  texto: ['body', 'O texto está vazio. Escreva ao menos um parágrafo.'],
};

/** Campos que faltam para ir ao ar, com a mensagem de cada um. */
export function publishErrors(d: Draft): Record<string, string> {
  const out: Record<string, string> = { ...draftErrors(d) };
  for (const missing of missingToPublish({ categoryId: d.categoryId || null, dek: d.dek, title: d.title, body: d.body })) {
    const entry = REQUIRED_MESSAGES[missing];
    if (entry) out[entry[0]] = entry[1];
  }
  return out;
}
