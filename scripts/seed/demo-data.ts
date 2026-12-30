/** Edição de demonstração: o portal "Gazeta do Vale" com notícias fictícias e fotos de domínio público ou Creative Commons. */

export interface DemoPhoto {
  alt: string;
  caption: string;
  credit: string;
  focalX: number;
  focalY: number;
}

export const PHOTOS: Record<string, DemoPhoto> = {
  f1: { alt: 'Ponte metálica treliçada sobre um rio, com margens verdes', caption: 'Ponte metálica sobre o rio, entre margens verdes', credit: 'Guohua Song / Pexels', focalX: 50, focalY: 45 },
  f2: { alt: 'Plenário com vereadores e público acompanhando a sessão', caption: 'Sessão no plenário, com público nas cadeiras', credit: 'Tony Webster / CC BY 2.0', focalX: 50, focalY: 55 },
  f3: { alt: 'Feira de produtores ao ar livre, com barracas e visitantes', caption: 'Barracas da feira de produtores no sábado', credit: 'DrThneed / CC BY 4.0', focalX: 50, focalY: 60 },
  f4: { alt: 'Vaca preta e branca em pasto com flores amarelas', caption: 'Gado leiteiro em pasto da região', credit: 'Keith Weller, USDA / domínio público', focalX: 50, focalY: 50 },
  f5: { alt: 'Jogo de futebol em campo com arquibancada ao fundo', caption: 'Jogo de base em campo com arquibancada', credit: 'PattayaPatrol / CC BY-SA 4.0', focalX: 50, focalY: 60 },
  f6: { alt: 'Maestro rege uma orquestra jovem durante o ensaio', caption: 'Orquestra jovem em ensaio', credit: 'Matt Jolly / CC BY-SA 4.0', focalX: 50, focalY: 50 },
  f7: { alt: 'Fachada de um posto de saúde de telhado inclinado', caption: 'Fachada do posto de saúde', credit: 'Dalton Scavassa / CC BY-SA 4.0', focalX: 50, focalY: 50 },
  f8: { alt: 'Rua alagada com cones de trânsito e um carro levantando água', caption: 'Rua alagada depois da chuva', credit: 'Dwayne Reilander / CC BY-SA 4.0', focalX: 50, focalY: 50 },
  f9: { alt: 'Ônibus-biblioteca com as portas abertas mostrando estantes de livros', caption: 'Biblioteca itinerante com as estantes à mostra', credit: 'Landolso / CC0', focalX: 50, focalY: 50 },
  f10: { alt: 'Rua de pedestres com lojas dos dois lados e gente caminhando', caption: 'Rua de comércio no centro', credit: 'Magpieturtle / CC BY 4.0', focalX: 50, focalY: 50 },
  f11: { alt: 'Trecho de rua em obras, com placa de pedestres e operários ao fundo', caption: 'Obra em rua do centro, com desvio de pedestres', credit: 'Fons Heijnsbroek / CC0', focalX: 50, focalY: 50 },
  f12: { alt: 'Atendimento de vacinação em um posto, com mães e crianças na fila', caption: 'Atendimento em posto de vacinação', credit: 'Jessica Dambruch, U.S. Army / domínio público', focalX: 50, focalY: 50 },
  f13: { alt: 'Coletores ao lado de um caminhão compactador de lixo', caption: 'Equipe de coleta em rua do bairro', credit: 'Carosaun / CC BY-SA 4.0', focalX: 50, focalY: 50 },
};

export const TEAM = [
  { key: 'helena', name: 'Helena Duarte', role: 'owner' },
  { key: 'rui', name: 'Rui Nakamura', role: 'reporter' },
  { key: 'tiago', name: 'Tiago Bastos', role: 'reporter' },
  { key: 'carol', name: 'Carolina Seabra', role: 'reporter' },
  { key: 'maria', name: 'Maria Aparecida de Albuquerque Montenegro Filho', role: 'reporter' },
] as const;

export type DemoStatus = 'live' | 'review' | 'draft' | 'scheduled';

export interface DemoArticle {
  title: string;
  dek: string;
  category: string;
  author: (typeof TEAM)[number]['key'];
  photo: keyof typeof PHOTOS | null;
  status: DemoStatus;
  slot?: 'manchete' | 'd1' | 'd2' | 'c1' | 'c2' | 'c3';
  /** minutos antes de agora (no ar) ou depois de agora (agendada) */
  offsetMin?: number;
  body?: string;
}

const PONTE = [
  'A ponte do Rio Pardo voltou a receber carros e ônibus nesta sexta-feira, depois de 14 meses de obra. A liberação ocorreu às 6h, com um agente de trânsito em cada cabeceira e sinalização provisória nos três cruzamentos mais próximos.',
  '> A gente ficou mais de um ano contornando pelo viaduto. Hoje levei oito minutos a menos até o trabalho.',
  'A prefeitura informou que a faixa da direita segue reservada a ônibus nos horários de pico e que o semáforo da praça da Matriz será reprogramado após a primeira semana, com base na contagem de veículos. Pedestres e ciclistas passam por uma passarela lateral de dois metros e meio.',
  '### O que muda para o motorista',
  'O limite de velocidade passa a ser de 40 km/h na travessia. Caminhões acima de doze toneladas continuam proibidos, e a fiscalização eletrônica começa a multar em 30 dias.',
  'Comerciantes das duas margens esperam a volta do movimento. Segundo a associação do centro, o fluxo de clientes caiu cerca de um quinto durante a obra, e a expectativa é recuperar o patamar anterior até a virada do ano, com a feira de produtores e as lojas abertas até mais tarde.',
  'A empresa responsável entregou o laudo final na quinta-feira. O documento aponta que a estrutura foi reforçada em quatro pontos e que a pista recebeu nova camada de asfalto, com drenagem refeita nas duas cabeceiras para evitar o acúmulo de água em dias de chuva forte.',
].join('\n\n');

export const ARTICLES: DemoArticle[] = [
  { title: 'Ponte do Rio Pardo reabre após 14 meses de obra e muda o trânsito do centro', dek: 'Travessia volta a receber carros e ônibus a partir das 6h; a prefeitura mantém um agente em cada cabeceira nos primeiros dias.', category: 'Cidade', author: 'helena', photo: 'f1', status: 'live', slot: 'manchete', offsetMin: 170, body: PONTE },
  { title: 'Câmara aprova orçamento de 2027 com reajuste menor para a saúde', dek: 'Votação terminou em 11 a 6 depois de duas sessões; emendas do bloco de oposição ficaram de fora.', category: 'Política', author: 'rui', photo: 'f2', status: 'live', slot: 'd1', offsetMin: 150 },
  { title: 'Feira de produtores passa a funcionar também às quartas, no pátio da estação', dek: 'Segundo dia de feira deve receber 40 bancas; horário será das 7h às 13h.', category: 'Cidade', author: 'tiago', photo: 'f3', status: 'live', slot: 'd2', offsetMin: 130 },
  { title: 'Preço do leite cai pelo terceiro mês e laticínios da região revisam contratos', dek: 'Produtores pedem prazo maior para renegociar; cooperativa fará reunião aberta na terça.', category: 'Economia', author: 'carol', photo: 'f4', status: 'live', slot: 'c1', offsetMin: 110 },
  { title: 'Time sub-17 vence o regional nos pênaltis e garante vaga na final estadual', dek: 'Goleiro defendeu duas cobranças; decisão será no estádio municipal.', category: 'Esporte', author: 'tiago', photo: 'f5', status: 'live', slot: 'c2', offsetMin: 90 },
  { title: 'Orquestra Jovem abre a temporada de fim de ano com entrada gratuita', dek: 'Programa reúne trilhas de cinema e três obras de compositores da região.', category: 'Cultura', author: 'carol', photo: 'f6', status: 'live', slot: 'c3', offsetMin: 70 },
  { title: 'Posto de saúde do bairro Alto estende atendimento até as 20h a partir de segunda', dek: 'Mudança vale por 90 dias e inclui vacinação e curativos no período da noite.', category: 'Saúde', author: 'helena', photo: 'f7', status: 'live', offsetMin: 50 },
  { title: 'Prefeitura apresenta plano de drenagem para as ruas alagadas do Jardim das Palmeiras', dek: 'Projeto prevê galerias novas em três trechos; obra depende de licitação.', category: 'Cidade', author: 'helena', photo: 'f8', status: 'review' },
  { title: 'Entrevista: a professora Maria Aparecida de Albuquerque Montenegro Filho e os trinta anos da biblioteca itinerante', dek: 'Ela conta como uma kombi com 800 livros virou o projeto de leitura mais antigo do vale.', category: 'Cultura', author: 'maria', photo: 'f9', status: 'scheduled', offsetMin: 20 * 60 },
  { title: 'Balanço de dezembro do comércio', dek: '', category: 'Economia', author: 'carol', photo: 'f10', status: 'draft' },
  { title: 'Obras na avenida Brasil terão desvio noturno', dek: 'Trecho entre a rodoviária e o viaduto fica fechado das 22h às 5h.', category: '', author: 'rui', photo: 'f11', status: 'draft' },
  { title: 'Vacinação contra a gripe amplia faixa etária no sábado', dek: 'Postos abrem das 8h às 14h; é preciso levar caderneta e documento.', category: 'Saúde', author: 'helena', photo: 'f12', status: 'scheduled', offsetMin: 44 * 60 },
  { title: 'Campeonato amador define as semifinais neste fim de semana', dek: 'Quatro times seguem vivos; jogos serão no campo da Vila Nova.', category: 'Esporte', author: 'tiago', photo: 'f5', status: 'review' },
  { title: 'Calendário de coleta de lixo muda no feriado de fim de ano', dek: 'Coleta noturna será mantida; roteiro de sábado passa para segunda.', category: 'Cidade', author: 'rui', photo: 'f13', status: 'scheduled', offsetMin: 68 * 60 },
];

/** Matérias de edições anteriores, para a paginação por cursor e a busca terem o que mostrar. */
export const ARCHIVE: [title: string, category: string, daysAgo: number][] = [
  ['Oficina de conserto de bicicletas atende de graça aos sábados', 'Cidade', 1], ['Reservatório chega a 71% e racionamento segue suspenso', 'Cidade', 2],
  ['Prefeito sanciona lei que cria o conselho do idoso', 'Política', 1], ['Vereadores debatem horário de funcionamento do comércio', 'Política', 3],
  ['Cooperativa abre vagas para colheita de fim de ano', 'Economia', 2], ['Padarias reajustam o pão francês em até 6%', 'Economia', 4],
  ['Corrida de rua reúne 1.200 atletas no parque', 'Esporte', 4], ['Vôlei feminino vence e lidera o grupo', 'Esporte', 5],
  ['Cine Vale reabre com sessões a preço popular', 'Cultura', 3], ['Feira do livro terá quarenta autores locais', 'Cultura', 6],
  ['Hospital regional inaugura sala de hemodiálise', 'Saúde', 2], ['Campanha de doação de sangue mira o fim de ano', 'Saúde', 5],
  ['Escola técnica abre matrículas para o primeiro semestre', 'Cidade', 6], ['Rodovia estadual terá pista dupla até a divisa', 'Cidade', 7],
  ['Orçamento participativo recebe 310 propostas', 'Política', 7], ['Safra de milho deve superar a estimativa inicial', 'Economia', 8],
];

export const fillerBody = (dek: string): string =>
  [
    dek || 'A informação foi confirmada à reportagem.',
    'O assunto foi acompanhado pela reportagem ao longo da semana e deve voltar à pauta nos próximos dias, com novos desdobramentos.',
    '> O assunto deve ganhar novos desdobramentos nos próximos dias, segundo a reportagem.',
    'Procurada, a assessoria responsável disse que divulgará mais detalhes assim que houver uma definição.',
  ].join('\n\n');
