/** Fotos enviadas ficam no R2 (`/media/<chave>`); as do seed de demonstração são arquivos estáticos (`static:demo/f1.jpg`). */
export function photoUrl(key: string | null): string | null {
  if (!key) return null;
  return key.startsWith('static:') ? `/${key.slice(7)}` : `/media/${key}`;
}
