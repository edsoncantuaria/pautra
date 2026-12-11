export interface Mail {
  to: string;
  subject: string;
  text: string;
}

export interface SmtpConfig {
  from: string;
  secure: 'tls' | 'starttls' | 'none';
  user?: string;
  pass?: string;
  hostname: string;
}

/** Canal já aberto com o servidor SMTP; o de produção usa `cloudflare:sockets`, os testes usam um roteiro. */
export interface SmtpTransport {
  readLine(): Promise<string | null>;
  write(data: string): Promise<void>;
  startTls(): Promise<void>;
  close(): Promise<void>;
}

export class SmtpError extends Error {}

const b64 = (text: string): string => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
const wrap76 = (text: string): string => text.match(/.{1,76}/g)?.join('\r\n') ?? '';

async function readReply(t: SmtpTransport): Promise<{ code: number; text: string }> {
  const lines: string[] = [];
  for (;;) {
    const line = await t.readLine();
    if (line === null) throw new SmtpError('O servidor de e-mail fechou a conexão.');
    lines.push(line);
    if (/^\d{3}( |$)/.test(line)) return { code: Number(line.slice(0, 3)), text: lines.join('\n') };
  }
}

async function command(t: SmtpTransport, line: string | null, expect: number[]): Promise<string> {
  if (line !== null) await t.write(`${line}\r\n`);
  const reply = await readReply(t);
  if (!expect.includes(reply.code)) throw new SmtpError(`SMTP respondeu ${reply.code}: ${reply.text.slice(0, 120)}`);
  return reply.text;
}

const address = (value: string): string => /<([^>]+)>/.exec(value)?.[1] ?? value;
const headerValue = (value: string): string => value.replace(/[\r\n]+/g, ' ');

export function buildMessage(mail: Mail, from: string, hostname: string, now: Date): string {
  const headers = [
    `From: ${headerValue(from)}`,
    `To: ${headerValue(mail.to)}`,
    `Subject: =?UTF-8?B?${b64(headerValue(mail.subject))}?=`,
    `Date: ${now.toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${hostname}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
  ];
  return `${headers.join('\r\n')}\r\n\r\n${wrap76(b64(mail.text))}\r\n`;
}

async function authenticate(t: SmtpTransport, user: string, pass: string): Promise<void> {
  await command(t, 'AUTH LOGIN', [334]);
  await command(t, b64(user), [334]);
  await command(t, b64(pass), [235]);
}

/** Conversa SMTP completa: EHLO, STARTTLS opcional, AUTH LOGIN, envelope e corpo. */
export async function smtpSend(t: SmtpTransport, config: SmtpConfig, mail: Mail, now = new Date()): Promise<void> {
  await command(t, null, [220]);
  await command(t, `EHLO ${config.hostname}`, [250]);
  if (config.secure === 'starttls') {
    await command(t, 'STARTTLS', [220]);
    await t.startTls();
    await command(t, `EHLO ${config.hostname}`, [250]);
  }
  if (config.user && config.pass) await authenticate(t, config.user, config.pass);
  await command(t, `MAIL FROM:<${address(config.from)}>`, [250]);
  await command(t, `RCPT TO:<${address(mail.to)}>`, [250, 251]);
  await command(t, 'DATA', [354]);
  await t.write(`${buildMessage(mail, config.from, config.hostname, now)}.\r\n`);
  await command(t, null, [250]);
  await t.write('QUIT\r\n');
}
