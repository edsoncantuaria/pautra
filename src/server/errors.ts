/** Erro de regra de negócio: vira JSON `{ error: { code, message, field? } }` com o status indicado. */
export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: 400 | 401 | 403 | 404 | 409 | 413 | 415 | 429 | 502 | 503 = 400,
    readonly field?: string,
  ) {
    super(message);
  }
}

export const notFound = (what: string): DomainError => new DomainError('not_found', `${what} não encontrada.`, 404);
export const forbidden = (message = 'Você não tem permissão para isso.'): DomainError =>
  new DomainError('forbidden', message, 403);

/** Campos inválidos de um formulário: `fields` traz a primeira mensagem de cada campo. */
export class ValidationError extends DomainError {
  constructor(readonly fields: Record<string, string>) {
    super('invalid', 'Revise os campos marcados.', 400);
  }
}
