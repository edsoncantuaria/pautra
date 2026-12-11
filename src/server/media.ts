import type { R2Bucket } from '@cloudflare/workers-types';
import { DomainError } from './errors';
import { newId } from './db';

export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

const SIGNATURES: { ext: 'jpg' | 'png' | 'webp'; type: string; test: (b: Uint8Array) => boolean }[] = [
  { ext: 'jpg', type: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'png', type: 'image/png', test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  {
    ext: 'webp',
    type: 'image/webp',
    test: (b) => String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP',
  },
];

/** O tipo vem dos primeiros bytes do arquivo, não do nome nem do cabeçalho enviado pelo navegador. */
export function detectImage(bytes: Uint8Array): { ext: string; type: string } | null {
  return SIGNATURES.find((s) => s.test(bytes)) ?? null;
}

export async function storePhoto(bucket: R2Bucket, newsroomId: string, bytes: Uint8Array): Promise<string> {
  if (bytes.byteLength > MAX_PHOTO_BYTES) throw new DomainError('too_large', 'A foto passa de 8 MB.', 413, 'photo');
  const kind = detectImage(bytes);
  if (!kind) throw new DomainError('bad_type', 'Escolha uma imagem JPG, PNG ou WebP.', 415, 'photo');
  const key = `${newsroomId}/${newId()}.${kind.ext}`;
  await bucket.put(key, bytes, { httpMetadata: { contentType: kind.type } });
  return key;
}
