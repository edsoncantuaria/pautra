# Decisões

## Referências

A issue não nomeia um repositório de referência de código limpo; a referência de stack e de qualidade é o produto irmão `sineta` (nunca o visual).

| Referência | O que espelhei | Onde | Divergência |
|---|---|---|---|
| `sineta` | Hono montado dentro do Worker, camadas `api/routes` → `content` (regra de negócio) → `db` | `src/server/` | Astro SSR para as páginas públicas e do painel, em vez de HTML estático |
| `sineta` | Autenticação (PBKDF2 + cookie `HttpOnly`, sessão por hash no D1), limite de tentativas em D1 por rota e IP | `src/server/auth/` | Papéis (dona/dono, editor, repórter) e convites; recuperação de senha por SMTP próprio sobre `cloudflare:sockets`, não por n8n |
| `sineta` | Validação Zod única no cliente e no servidor; erros por campo | `src/lib/validation.ts` | Mensagens de erro devolvidas no formato `{ error: { code, message, fields } }` |
| `sineta` | Testes de integração com D1 em memória (Miniflare) e migrations reais; e2e com Playwright e dobles de provedor | `test/`, `e2e/`, `scripts/stack.mjs` | Miniflare 4 (a 5 mudou a API de opções); servidor SMTP e FCM de mentira sobem juntos com o app |
| `sineta` | ESLint estrito sem `any`/`ts-ignore`, `check` = typecheck + lint | `eslint.config.mjs` | Regras de hooks do React 19; `set-state-in-effect` desligada de propósito (buscar dados ao montar chama `setState` depois do `await`) |
| Flutter (template oficial) | `flutter_localizations` + ARB com `gen_l10n`, serviços por `InheritedWidget`, doubles nos testes | `app/lib/` | Sem gerenciador de estado externo: telas pequenas, estado local |

## Decisões

- **Multi-jornal por caminho** (`/j/<jornal>`), não por subdomínio: funciona em `workers.dev` e em domínio próprio sem DNS curinga. Quem tem mais de um jornal troca pelo seletor do cabeçalho.
- **Marcação simples no texto** (`###`, `> `, `- `, `**`, `*`, `[t](https://…)`): o texto é escapado antes de a marcação ser aplicada, então não há como injetar HTML; o mesmo formato é lido pelo app. Alternativa descartada: editor rico (contenteditable) com HTML guardado, que exigiria sanitizador.
- **Tempo de leitura** vem de `wordsOf`/`readMinutes` (palavras ÷ 200, mínimo 1), guardado em `words` e usado igual no editor, no portal e no app (Dart espelha a mesma regra, testada dos dois lados).
- **"Mais lidas" foi cortada**: exigiria contador de escrita a cada leitura, o contrário de leitura barata. Entrou "Últimas".
- **Cache de borda** na Cache API com `s-maxage` igual ao TTL do jornal e cabeçalho `x-cache`; toda mutação chama `purge()` das URLs afetadas (home, editoria, matéria, RSS). O cron de 1 minuto também limpa ao publicar agendadas.
- **D1 barato:** índice por `(jornal, situação, publicada em DESC, id DESC)` e por editoria; paginação por cursor `<data>.<id>` (sem `OFFSET`); colunas explícitas; busca em FTS5 com tabela externa e gatilhos, filtrando o jornal pela coluna `nid`. **Limite conhecido:** um termo presente em muitas matérias ainda lê o conjunto casado para ordenar por data (10 000 linhas no pior caso medido, contra 25 000 do `LIKE`). Se virar problema, o próximo passo é ordenar por `rank` do FTS e limitar antes do `JOIN`.
- **Push:** o servidor só envia a tópicos (`<jornal>__<editoria>`); o aparelho assina o tópico e informa as editorias escolhidas ao portal, que guarda apenas a contagem de leitores. Provedor real por variável de ambiente; sem credenciais a rota responde 503.
- **Senha:** PBKDF2-SHA256 com 100 mil iterações, o teto do WebCrypto nos Workers. Argon2/scrypt exigiriam WASM e CPU acima do limite do plano gratuito.
- **`astro check` não é usado:** o language server instalado falha ao converter `.astro` (incompatibilidade do compilador). O typecheck é `tsc --noEmit` nos `.ts/.tsx`, e as páginas `.astro` são exercidas pelo build e pelo e2e.
- **Fonte no app:** o app pede `Literata` com fallback para serifa do sistema; empacotar a fonte exigiria TTF (o portal usa WOFF2).
- **Navegação do painel:** barra lateral em tom de papel (224 px, recolhida em 56 px) com "Nova matéria" no topo; abre recolhida no editor e abaixo de 1024 px; no celular vira barra inferior. O estado recolhido fica no aparelho.
- **Rolagem:** a partir de 768 px o painel rola dentro da própria área (não no documento) e, no editor a partir de 1024 px, texto e prévia rolam separadamente; modal aberto trava as duas.
- **Busca no portal é cacheada pelo TTL do jornal** e não é limpa por termo ao publicar; a regra de visibilidade é garantida na consulta (testada em `test/integration/jornada.test.ts`).
- **GIF de prévia:** não gerado; o repositório traz capturas por tela e largura (`npm run screenshots`).

## Métricas de código (`python3 _padrao/medir_codigo.py .`, 2026-12-11)

Projeto novo: não há linha de base anterior. Correções feitas durante a implementação ficam registradas abaixo.

| Medida | Resultado |
|---|---|
| Arquivos de produção (ts/tsx/mjs/js) | 104 |
| Acima de 300 linhas / acima de 500 | 0 / 0 |
| Maior arquivo | `src/panel/editor/Editor.tsx`, 242 linhas |
| `any`, `@ts-ignore` | 0 |
| `console.log` | 0 |
| TODO/FIXME | 0 |

Antes/depois nas correções internas:

| Ponto | Antes | Depois |
|---|---|---|
| `Mesa.tsx` | 2 `eslint-disable` de hooks | 0; `place` deixou de ser `useCallback` e o efeito de `?publicar=` lista as dependências reais |
| `useLoad` | `useCallback` com dependências dinâmicas e `eslint-disable` | recebe função estável de módulo; sem `eslint-disable` |
| `Mirror.tsx` | ref passada dentro de `props` espalhado para filhos (`react-hooks/refs`) | `sheet` separado das props dos filhos |
| Arquivos gerados | `.wrangler/tmp` (~33 mil linhas) e `any` em `.astro/content.d.ts` contavam como código | `scripts/tidy-generated.mjs` limpa depois do build e do e2e |

## Testes

Vitest 70 (unidade 18 + integração 52), Playwright 10, Flutter 16.
