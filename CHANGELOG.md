# Changelog

Formato [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), versões [SemVer](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Adicionado
- Foto do autor: envio em Ajustes → Sua foto (JPG, PNG ou WebP até 8 MB, formato conferido pelos bytes), com trocar e remover; aparece na assinatura da matéria, na capa do portal, na fila e no espelho da Mesa, na equipe e no cabeçalho. Sem foto, placeholder próprio com as iniciais; matéria sem capa também ganha placeholder próprio.
- Componentes próprios no lugar de controles nativos visíveis: seletor (listbox com teclado), calendário com hora para o agendamento, caixa de seleção, rádio, controle deslizante do ponto focal e busca sem botão nativo.

### Alterado
- Visual enterprise estrito em painel, portal, landing e app: fundo branco/cinza neutro, Inter 13px, bordas finas, raio máximo de 6px e rubi só como acento fino (filete, link, foco e ponto de status). Capturas regeneradas.
- Renomeado para Pautra (antes Kronel; banco `pautra-db`, bucket `pautra-media`, pacote móvel `br.dev.pautra`). Identidade âmbar sobre noite quente, Literata + Sofia Sans empacotadas, ícones lucide, sidebar recolhível, landing com bancada interativa (publicar ou agendar monta a capa e o feed RSS). Histórico abaixo menciona o nome anterior.
- Identidade anterior (nome Kronel): Painel, portal e app em neutro denso e quieto (neutros quentes, bordas finas, raio 6–8, sombra mínima, números tabulares), com salmão e rubi só como acento; a landing mantém o campo profundo de tijolo com o conteúdo em folha. Trio de estados no ar (selo rubi), agendada (sépia) e retirada (preto-café riscado), sempre com ícone e rótulo. Identificadores internos de banco e de pacote móvel mantidos para não quebrar instalações existentes.

## [1.0.0] - 2026-12-11

### Adicionado
- Portal público por jornal em `/j/<jornal>` (capa, editoria, matéria, busca com destaque, RSS, sitemap), com cache de borda limpo na publicação.
- Painel editorial: Mesa de pauta (fila + espelho da capa), editor com título e linha fina no topo, capa com ponto focal 3:2, prévia sincronizada, agenda, push por editoria e ajustes (portal, editorias, equipe, jornais).
- Contas com papéis, convites por e-mail, recuperação de senha por link de uso único enviado por SMTP.
- Push por editoria via FCM HTTP v1, com limite de 3 por editoria por dia.
- API pública para o app e aplicativo Flutter (Android e iOS) com capa, matéria, favoritas, leitura offline, compartilhar e alertas por editoria; EN, pt-BR e ES.
- Otimização de leitura no D1: índices, paginação por cursor, colunas explícitas, FTS5 e cache de borda (medição em `docs/decisions.md`).
- Testes: Vitest (unidade e integração), Playwright (fluxos, acessibilidade, 4 larguras), Flutter (unidade e widget). CI no GitHub Actions.
