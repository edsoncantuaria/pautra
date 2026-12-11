import { z } from 'zod';

/** Regras compartilhadas: o servidor é a autoridade e o painel reaproveita os mesmos esquemas para avisar antes de enviar. */

export const email = z
  .string({ required_error: 'Escreva um e-mail válido, como nome@jornal.com.br.' })
  .trim()
  .toLowerCase()
  .max(254, 'O e-mail é longo demais.')
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'Escreva um e-mail válido, como nome@jornal.com.br.');

export const password = z
  .string({ required_error: 'Escolha uma senha.' })
  .min(8, 'A senha precisa ter pelo menos 8 caracteres.')
  .max(128, 'A senha pode ter até 128 caracteres.')
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Use letras e pelo menos um número.');

const personName = z.string().trim().min(2, 'Escreva seu nome.').max(80, 'O nome pode ter até 80 caracteres.');
const newsroomName = z.string().trim().min(2, 'Dê um nome ao portal.').max(80, 'O nome do portal pode ter até 80 caracteres.');

export const registerInput = z.object({
  name: personName,
  newsroom: newsroomName.optional(),
  email,
  password,
  invite: z.string().min(10).max(200).optional(),
  accept: z.literal(true, { errorMap: () => ({ message: 'Aceite os termos para criar a conta.' }) }),
});

export const loginInput = z.object({
  email,
  password: z.string().min(1, 'Escreva sua senha.').max(128),
  invite: z.string().min(10).max(200).optional(),
});

export const forgotInput = z.object({ email });
export const resetInput = z.object({ token: z.string().min(10).max(200), password });

export const newsroomInput = z.object({
  name: newsroomName,
  tagline: z.string().trim().max(120, 'A frase pode ter até 120 caracteres.').default(''),
  locale: z.enum(['pt-BR', 'en', 'es']).default('pt-BR'),
  cacheTtl: z.union([z.literal(30), z.literal(60), z.literal(300)]).default(60),
});

export const categoryInput = z.object({
  name: z.string().trim().min(3, 'Dê um nome com pelo menos 3 letras.').max(40, 'O nome pode ter até 40 caracteres.'),
});

export const inviteInput = z.object({ email, role: z.enum(['editor', 'reporter']) });
export const roleInput = z.object({ role: z.enum(['editor', 'reporter']) });

export const ARTICLE_LIMITS = { title: 140, dek: 220, caption: 140, credit: 60, body: 60_000 } as const;

export const articleInput = z.object({
  title: z.string().trim().min(8, 'O título precisa ter pelo menos 8 caracteres.').max(ARTICLE_LIMITS.title),
  dek: z.string().trim().max(ARTICLE_LIMITS.dek, `A linha fina pode ter até ${ARTICLE_LIMITS.dek} caracteres.`).default(''),
  body: z.string().max(ARTICLE_LIMITS.body, 'O texto passou do limite de 60 mil caracteres.').default(''),
  categoryId: z.string().length(32).nullable().default(null),
  authorId: z.string().length(32).nullable().default(null),
  photoKey: z.string().max(200).nullable().default(null),
  photoAlt: z.string().trim().max(200).default(''),
  photoCaption: z.string().trim().max(ARTICLE_LIMITS.caption).default(''),
  photoCredit: z.string().trim().max(ARTICLE_LIMITS.credit).default(''),
  focalX: z.number().int().min(0).max(100).default(50),
  focalY: z.number().int().min(0).max(100).default(50),
});
export type ArticleInput = z.infer<typeof articleInput>;

export const SLOT_KEYS = ['manchete', 'd1', 'd2', 'c1', 'c2', 'c3', 'c4'] as const;
export type SlotKey = (typeof SLOT_KEYS)[number];
export const slotKey = z.enum(SLOT_KEYS);

/** `auto` encaixa no primeiro espaço livre da capa, na ordem manchete, destaques e colunas. */
export const publishInput = z.object({ slot: z.union([slotKey, z.literal('auto')]).nullable().default(null) });
export const scheduleInput = z.object({ at: z.number().int().positive() });
export const statusInput = z.object({ status: z.enum(['draft', 'review']) });
export const mirrorInput = z.object({ articleId: z.string().length(32).nullable() });

export const pushInput = z.object({
  categoryId: z.string().length(32),
  articleId: z.string().length(32).nullable().default(null),
  title: z.string().trim().min(10, 'Escreva pelo menos 10 caracteres para o aviso.').max(70, 'O aviso pode ter até 70 caracteres.'),
});

export const deviceInput = z.object({
  token: z.string().min(20).max(400),
  categories: z.array(z.string().regex(/^[a-z0-9-]{1,80}$/)).max(40),
});

/** Primeira mensagem de erro por campo, no formato que os formulários mostram. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

/** O que falta para publicar: bloqueio de publicação mostrado na fila. */
export function missingToPublish(a: { categoryId: string | null; dek: string; title: string; body: string }): string[] {
  const missing: string[] = [];
  if (!a.categoryId) missing.push('editoria');
  if (!a.dek.trim()) missing.push('linha fina');
  if (!a.body.trim()) missing.push('texto');
  return missing;
}
