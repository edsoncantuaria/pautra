import type { Env } from '../../env';
import { DomainError } from '../errors';
import { type Mail, type SmtpConfig, type SmtpTransport, smtpSend } from './smtp';

export interface Mailer {
  send(mail: Mail): Promise<void>;
}

/** Transporte real: socket TCP do Workers, com TLS direto (465), STARTTLS (587) ou sem TLS (só para teste local). */
async function openSocket(host: string, port: number, secure: SmtpConfig['secure']): Promise<SmtpTransport> {
  const { connect } = await import('cloudflare:sockets');
  const secureTransport = secure === 'tls' ? 'on' : secure === 'starttls' ? 'starttls' : 'off';
  let socket = connect({ hostname: host, port }, { secureTransport, allowHalfOpen: false });
  let reader = socket.readable.getReader();
  let writer = socket.writable.getWriter();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = '';

  return {
    async readLine() {
      for (;;) {
        const end = buffer.indexOf('\r\n');
        if (end >= 0) {
          const line = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          return line;
        }
        const chunk = await reader.read();
        if (chunk.done) return null;
        buffer += decoder.decode(chunk.value, { stream: true });
      }
    },
    write: (data) => writer.write(encoder.encode(data)),
    async startTls() {
      reader.releaseLock();
      writer.releaseLock();
      socket = socket.startTls();
      reader = socket.readable.getReader();
      writer = socket.writable.getWriter();
    },
    close: () => socket.close(),
  };
}

/** `null` quando o SMTP não foi configurado: a rota responde com erro visível em vez de fingir que enviou. */
export function createMailer(env: Env): Mailer | null {
  if (!env.SMTP_HOST || !env.SMTP_FROM) return null;
  const secure = env.SMTP_SECURE ?? 'tls';
  const port = Number(env.SMTP_PORT ?? (secure === 'tls' ? 465 : 587));
  const config: SmtpConfig = {
    from: env.SMTP_FROM,
    secure,
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
    hostname: new URL(env.APP_URL).hostname,
  };
  const host = env.SMTP_HOST;
  return {
    async send(mail) {
      const transport = await openSocket(host, port, secure);
      try {
        await smtpSend(transport, config, mail);
      } catch (error) {
        throw new DomainError('mail_failed', 'Não consegui enviar o e-mail agora. Tente de novo em instantes.', 502);
      } finally {
        await transport.close().catch(() => undefined);
      }
    },
  };
}

export function requireMailer(mailer: Mailer | null): Mailer {
  if (!mailer) {
    throw new DomainError('mail_unavailable', 'O envio de e-mail não está configurado neste servidor. Avise o administrador.', 503);
  }
  return mailer;
}
