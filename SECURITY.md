# Segurança / Security

## Reportar uma vulnerabilidade

Não abra issue pública. Use o [aviso privado de segurança do GitHub](../../security/advisories/new) deste repositório. Respondo em até 5 dias úteis.

Please do not open a public issue. Use GitHub's private security advisory for this repository.

## O que o projeto já faz

- Senhas com PBKDF2-SHA256 (100 mil iterações, o teto do WebCrypto nos Workers), sal único por conta.
- Sessão em cookie `HttpOnly`, `SameSite=Lax` (e `Secure` com `COOKIE_SECURE=1`); só o hash do token fica no D1.
- Limite de tentativas por rota e por IP (`rate_hits`, janela fixa) em login, cadastro, recuperação, troca de senha, envio de foto e registro de aparelho.
- Mutações só do mesmo site (Origin / Sec-Fetch-Site).
- Recuperação de senha: link de uso único, 1 hora, enviado por SMTP; sem SMTP a rota responde erro visível e nunca devolve o token ao navegador. A resposta é igual para e-mail sem conta.
- Texto das matérias é escapado antes de a marcação ser aplicada; links só `http(s)`.
- Envio de foto confere os bytes iniciais do arquivo (JPEG, PNG, WebP), limite de 8 MB.
- Papéis (dona/dono, editor, repórter) conferidos no servidor em toda rota.
- Nenhum segredo no repositório: SMTP e FCM entram por variável de ambiente (`wrangler secret`).

## Fora de escopo

Domínio próprio, WAF e cabeçalhos de borda dependem da conta Cloudflare de quem publica.
