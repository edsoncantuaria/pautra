import { describe, expect, it } from 'vitest';
import { SmtpError, type SmtpTransport, buildMessage, smtpSend } from '../../src/server/mail/smtp';

/** Servidor de roteiro: responde na ordem e registra o que o cliente escreveu. */
function script(replies: string[]): { transport: SmtpTransport; written: string[]; tls: { started: boolean } } {
  const queue = [...replies];
  const written: string[] = [];
  const tls = { started: false };
  return {
    written,
    tls,
    transport: {
      readLine: async () => queue.shift() ?? null,
      write: async (data) => void written.push(data),
      startTls: async () => void (tls.started = true),
      close: async () => undefined,
    },
  };
}

const mail = { to: 'ana@jornal.test', subject: 'Redefinir senha', text: 'Olá, Ana.\nLink: https://x.test/r?token=abc' };
const config = { from: 'Tiragem <no-reply@tiragem.test>', secure: 'none' as const, hostname: 'app.test' };

describe('SMTP', () => {
  it('monta a mensagem com assunto em UTF-8 e corpo em base64', () => {
    const raw = buildMessage(mail, config.from, config.hostname, new Date('2026-12-11T12:00:00Z'));
    expect(raw).toContain('To: ana@jornal.test');
    expect(raw).toContain('Content-Transfer-Encoding: base64');
    const body = raw.split('\r\n\r\n')[1]?.replace(/\s+/g, '') ?? '';
    expect(atob(body)).toContain('Link: https://x.test');
  });

  it('conversa completa sem TLS nem senha', async () => {
    const { transport, written } = script(['220 oi', '250 ok', '250 ok', '250 ok', '354 vai', '250 enfileirada']);
    await smtpSend(transport, config, mail);
    expect(written[0]).toBe('EHLO app.test\r\n');
    expect(written).toContain('MAIL FROM:<no-reply@tiragem.test>\r\n');
    expect(written).toContain('RCPT TO:<ana@jornal.test>\r\n');
    expect(written.at(-1)).toBe('QUIT\r\n');
  });

  it('STARTTLS e AUTH LOGIN na ordem certa', async () => {
    const { transport, written, tls } = script(['220 oi', '250 ok', '220 pronto', '250 ok', '334 U', '334 P', '235 ok', '250 ok', '250 ok', '354 vai', '250 ok']);
    await smtpSend(transport, { ...config, secure: 'starttls', user: 'u', pass: 'p' }, mail);
    expect(tls.started).toBe(true);
    expect(written.indexOf('STARTTLS\r\n')).toBeLessThan(written.indexOf('AUTH LOGIN\r\n'));
    expect(written).toContain(`${btoa('u')}\r\n`);
  });

  it('falha de forma visível quando o servidor recusa o destinatário', async () => {
    const { transport } = script(['220 oi', '250 ok', '250 ok', '550 sem caixa']);
    await expect(smtpSend(transport, config, mail)).rejects.toBeInstanceOf(SmtpError);
  });

  it('não deixa quebra de linha do assunto injetar cabeçalho', () => {
    const raw = buildMessage({ ...mail, subject: 'a\r\nBcc: x@y.z' }, config.from, config.hostname, new Date());
    expect(raw).not.toMatch(/\r\nBcc:/);
  });
});
