// Sobe o portal compilado com dobles locais dos provedores: servidor SMTP de caixa de entrada e FCM de mentira.
// Uso: node scripts/stack.mjs <porta>. Portas: <porta> app, +1 controle (/mail, /push), +2 SMTP, +3 FCM.
import { generateKeyPairSync } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { createServer as createHttp } from 'node:http';
import { createServer as createTcp } from 'node:net';

const port = Number(process.argv[2] ?? 4333);
const persist = process.env.E2E_PERSIST ?? '.wrangler/e2e';
const mails = [];
const pushes = [];

function smtpSink() {
  return createTcp((socket) => {
    let data = false;
    let raw = '';
    let rcpt = '';
    socket.write('220 sink ESMTP\r\n');
    let buffer = '';
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      for (;;) {
        if (data) {
          const end = buffer.indexOf('\r\n.\r\n');
          if (end < 0) {
            raw += buffer;
            buffer = buffer.slice(-4);
            raw = raw.slice(0, raw.length - 4);
            return;
          }
          raw += buffer.slice(0, end);
          buffer = buffer.slice(end + 5);
          data = false;
          mails.push({ to: rcpt, ...parseMail(raw) });
          raw = '';
          socket.write('250 queued\r\n');
          continue;
        }
        const at = buffer.indexOf('\r\n');
        if (at < 0) return;
        const line = buffer.slice(0, at);
        buffer = buffer.slice(at + 2);
        const verb = line.slice(0, 4).toUpperCase();
        if (verb === 'EHLO' || verb === 'HELO') socket.write('250 sink\r\n');
        else if (verb === 'MAIL') socket.write('250 ok\r\n');
        else if (verb === 'RCPT') {
          rcpt = /<([^>]+)>/.exec(line)?.[1] ?? '';
          socket.write('250 ok\r\n');
        } else if (verb === 'DATA') {
          data = true;
          socket.write('354 go\r\n');
        } else if (verb === 'QUIT') {
          socket.end('221 bye\r\n');
        } else socket.write('250 ok\r\n');
      }
    });
    socket.on('error', () => undefined);
  });
}

function parseMail(raw) {
  const [head = '', ...rest] = raw.split('\r\n\r\n');
  const body = rest.join('\r\n\r\n').replace(/\s+/g, '');
  const subject = /Subject: =\?UTF-8\?B\?([^?]+)\?=/.exec(head)?.[1] ?? '';
  return { subject: Buffer.from(subject, 'base64').toString('utf8'), text: Buffer.from(body, 'base64').toString('utf8') };
}

const json = (res, value, status = 200) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(value));
};

function fcmStub() {
  return createHttp((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      if (req.url === '/token') return json(res, { access_token: 'stub-token', expires_in: 3600 });
      if (req.url?.endsWith('/messages:send')) {
        pushes.push(JSON.parse(body || '{}'));
        return json(res, { name: 'projects/stub/messages/1' });
      }
      return json(res, { error: 'not found' }, 404);
    });
  });
}

function control() {
  return createHttp((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    if (url.pathname === '/mail') {
      const to = url.searchParams.get('to');
      return json(res, mails.filter((m) => !to || m.to === to));
    }
    if (url.pathname === '/push') return json(res, pushes);
    return json(res, { error: 'not found' }, 404);
  });
}

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
const listen = (server, p) => new Promise((resolve) => server.listen(p, '127.0.0.1', resolve));

await listen(control(), port + 1);
await listen(smtpSink(), port + 2);
await listen(fcmStub(), port + 3);

const vars = {
  APP_URL: `http://127.0.0.1:${port}`,
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: String(port + 2),
  SMTP_SECURE: 'none',
  SMTP_FROM: 'Tiragem <no-reply@tiragem.test>',
  FCM_PROJECT_ID: 'stub',
  FCM_CLIENT_EMAIL: 'stub@stub.iam.test',
  FCM_PRIVATE_KEY: privateKey.replaceAll('\n', '\\n'),
  FCM_API_BASE: `http://127.0.0.1:${port + 3}`,
  FCM_TOKEN_URL: `http://127.0.0.1:${port + 3}/token`,
};
const args = ['wrangler', 'dev', '--local', '--port', String(port), '--ip', '127.0.0.1', '--persist-to', persist, ...Object.entries(vars).flatMap(([k, v]) => ['--var', `${k}:${v}`])];
const child = spawn('npx', args, { stdio: 'inherit', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
const stop = () => child.kill('SIGTERM');
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
child.on('exit', (code) => {
  spawnSync('node', ['scripts/tidy-generated.mjs']);
  process.exit(code ?? 0);
});
