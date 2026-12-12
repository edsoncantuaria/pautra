/** Iniciais do placeholder próprio de quem ainda não tem foto. */
export const initialsOf = (name: string): string =>
  name.split(' ').filter((w) => w.length > 2).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'K';
