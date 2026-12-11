import { type Db } from '../db';
import type { Mailer } from '../mail/mailer';
import { passwordResetMail } from '../mail/templates';
import { randomToken, sha256Hex } from './crypto';
import { findUserByEmail } from './service';

const RESET_TTL_MS = 60 * 60 * 1000;

/**
 * Envia o link de uso único por e-mail. Para um e-mail sem conta não envia nada e responde igual,
 * então a tela não revela quem tem conta.
 */
export async function requestPasswordReset(db: Db, mailer: Mailer, appUrl: string, email: string, now: number): Promise<void> {
  const user = await findUserByEmail(db, email);
  if (!user) return;
  const token = randomToken();
  await db
    .prepare('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256Hex(token), user.id, now + RESET_TTL_MS)
    .run();
  await mailer.send(passwordResetMail(email, user.name, `${appUrl}/recuperar?token=${token}`));
}
