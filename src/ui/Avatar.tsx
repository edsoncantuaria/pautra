import { initialsOf } from '../lib/initials';

/** Foto da pessoa; sem foto, placeholder próprio com as iniciais (nunca ícone genérico do sistema). */
export function Avatar({ name, photoUrl, size = 32 }: { name: string; photoUrl?: string | null; size?: number }) {
  return photoUrl ? (
    <img className="av av-photo" src={photoUrl} alt="" width={size} height={size} style={{ width: size, height: size }} loading="lazy" decoding="async" />
  ) : (
    <i className="av" aria-hidden="true" style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.42)) }}>{initialsOf(name)}</i>
  );
}
