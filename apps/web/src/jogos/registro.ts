import type { Component } from 'svelte';
import { idAtual } from '../lib/jogos-unidos.ts';

/** Catálogo da v1. Cada jogo é carregado só quando aberto (o app inicia leve). */
export type Jogadores = '1' | '2' | '1-2' | '2-4' | '1-4' | '2+' | '3+';

export interface ItemJogo {
  id: string;
  nome: string;
  descricao: string;
  icone: string;
  jogadores: Jogadores;
  carregar?: () => Promise<{ default: Component }>;
}

interface GrupoJogos {
  id: string;
  nome: string;
  icone: string;
  /** Uma linha curta para o cartão da categoria. */
  descricao: string;
  jogos: ItemJogo[];
}

const j = (
  id: string, nome: string, descricao: string, icone: string, jogadores: Jogadores,
  carregar?: ItemJogo['carregar'],
): ItemJogo => ({ id, nome, descricao, icone, jogadores, carregar });

export const GRUPOS: GrupoJogos[] = [
  {
    id: 'logica', icone: 'puzzle', nome: 'Lógica', descricao: 'Deduza onde fica cada coisa', jogos: [
      j('minas', 'Campo Minado', 'Abra as casas sem explodir', 'bomb', '1', () => import('./minas/Minas.svelte')),
      j('nonograma', 'Nonograma', 'Pinte as casas pelas pistas', 'grid-dots', '1', () => import('./nonograma/Nonograma.svelte')),
      j('charada', 'Charada de Einstein', 'Quem mora em cada casa?', 'home', '1', () => import('./charada/Charada.svelte')),
      j('akari', 'Akari', 'Ilumine a grade com lâmpadas', 'bulb', '1', () => import('./akari/Akari.svelte')),
      j('tendas', 'Tendas', 'Uma tenda ao lado de cada árvore', 'tent', '1', () => import('./tendas/Tendas.svelte')),
      j('pontes', 'Pontes', 'Ligue as ilhas com pontes', 'building-bridge-2', '1', () => import('./pontes/Pontes.svelte')),
      j('rainhas', 'Rainhas', 'Uma coroa por linha, coluna e região', 'crown', '1', () => import('./rainhas/Rainhas.svelte')),
      j('ligue', 'Ligue os Números', 'Ligue os pares e preencha a grade', 'route', '1', () => import('./ligue/Ligue.svelte')),
      j('luzes', 'Apague as Luzes', 'Cada toque inverte uma cruz', 'bulb-off', '1', () => import('./luzes/Luzes.svelte')),
      j('codigo-cor', 'Código da Cor', 'Ache o hexadecimal em seis palpites', 'color-swatch', '1', () => import('./codigo-cor/CodigoCor.svelte')),
      j('slitherlink', 'Slitherlink', 'Um laço só, pelos números', 'route', '1', () => import('./slitherlink/Slitherlink.svelte')),
    ],
  },
  {
    id: 'numeros', icone: 'math-symbols', nome: 'Números', descricao: 'Sudoku, somas e contas', jogos: [
      j('sudoku', 'Sudoku', 'Clássico ou com regras combinadas', 'grid-3x3', '1', () => import('./sudoku/Sudoku.svelte')),
      j('sumplete', 'Sumplete', 'Apague números até as somas baterem', 'sum', '1', () => import('./sumplete/Sumplete.svelte')),
      j('2048', '2048', 'Junte as peças iguais até chegar a 2048', 'square-number-2', '1', () => import('./dois-mil/DoisMil.svelte')),
      j('conta', 'Aritmética', 'Chegue ao alvo com seis números', 'math-symbols', '1', () => import('./conta/Conta.svelte')),
    ],
  },
  {
    id: 'encaixar', icone: 'arrows-move', nome: 'Mover e encaixar', descricao: 'Deslize, pule e arrume as peças', jogos: [
      j('blocos', 'Blocos', 'Encaixe as peças e limpe linhas e quadrados', 'layout-grid', '1', () => import('./blocos/Blocos.svelte')),
      j('resta-um', 'Resta Um', 'Pule as peças até sobrar uma', 'circle-dot', '1', () => import('./resta-um/RestaUm.svelte')),
      j('separe', 'Separe as Cores', 'Uma cor em cada tubo', 'test-pipe', '1', () => import('./separe/Separe.svelte')),
      j('rush', 'Desbloqueio', 'Deslize os blocos e liberte a peça', 'arrows-move', '1', () => import('./rush/Rush.svelte')),
      j('deslizante', '15 Deslizante', 'Ponha os números em ordem', 'grid-3x3', '1', () => import('./deslizante/Deslizante.svelte')),
      j('setas', 'Livre as Setas', 'Tire as setas na ordem certa', 'arrow-big-right', '1', () => import('./setas/Setas.svelte')),
      j('hanoi', 'Torre de Hanói', 'Leve a torre de uma haste para outra', 'stack-2', '1', () => import('./hanoi/Hanoi.svelte')),
      j('desembaraco', 'Desembaraço', 'Arraste até nenhuma linha cruzar', 'vector-triangle', '1', () => import('./desembaraco/Desembaraco.svelte')),
    ],
  },
  {
    id: 'arcade', icone: 'device-gamepad-2', nome: 'Arcade', descricao: 'Reflexo e recorde, uma partida por vez', jogos: [
      j('cobrinha', 'Cobrinha', 'Coma e cresça sem bater', 'arrows-move', '1', () => import('./cobrinha/Cobrinha.svelte')),
      j('despenca', 'Despenca', 'Encaixe as peças que caem e feche linhas', 'layout-grid', '1', () => import('./despenca/Despenca.svelte')),
      j('tijolos', 'Quebra-Tijolos', 'Rebata a bola e derrube a parede', 'arrows-move', '1', () => import('./tijolos/Tijolos.svelte')),
    ],
  },
  {
    id: 'palavras', icone: 'abc', nome: 'Palavras', descricao: 'Termo, roda e cruzadas', jogos: [
      j('forca', 'Forca', 'Descubra a palavra antes do boneco', 'abc', '1-2', () => import('./forca/Forca.svelte')),
      j('conexoes', 'Conexões', 'Quatro grupos escondidos em 16 palavras', 'link', '1', () => import('./conexoes/Conexoes.svelte')),
      j('termo', 'Termo', 'A palavra em seis tentativas, com Dueto e Quarteto', 'abc', '1', () => import('./palavras/Termo.svelte')),
      j('roda', 'Roda de Letras', 'Forme palavras com as letras da roda', 'letter-case', '1', () => import('./palavras/Roda.svelte')),
      j('cruzadas', 'Palavras Cruzadas', 'Grade livre ou densa, com dicas curtas', 'keyboard', '1', () => import('./palavras/Cruzadas.svelte')),
      j('escada', 'Escada de Palavras', 'Troque uma letra por vez até a palavra final', 'stairs', '1', () => import('./escada/Escada.svelte')),
      j('criptograma', 'Criptograma', 'Cada letra virou um número', 'lock', '1', () => import('./criptograma/Criptograma.svelte')),
      j('caca', 'Caça-palavras', 'Ache as palavras do tema escondidas na grade', 'search', '1', () => import('./caca/Caca.svelte')),
    ],
  },
  {
    id: 'conhecimento', icone: 'brain', nome: 'Conhecimento e memória', descricao: 'Perguntas, filmes e memória', jogos: [
      j('linha-tempo', 'Linha do Tempo', 'Ponha os acontecimentos históricos na ordem', 'timeline', '1', () => import('./linha-tempo/LinhaTempo.svelte')),
      j('perguntas', 'Quiz', 'Escolha o tema e responda; três erros e acaba', 'message-question', '1-4', () => import('./conhecimento/Perguntas.svelte')),
      j('milhao', 'Quem Quer Ter um Milhão', '15 perguntas até o milhão', 'trophy', '1', () => import('./milhao/Milhao.svelte')),
      j('filme', 'Adivinhe o Filme', 'Até seis pistas para acertar', 'movie', '1', () => import('./conhecimento/Filme.svelte')),
      j('sequencia', 'Memória em Cores', 'Repita a sequência que cresce', 'circles', '1', () => import('./sequencia/Sequencia.svelte')),
    ],
  },
  {
    id: 'grupo', icone: 'users-group', nome: 'Em grupo', descricao: 'Para jogar junto, passando um celular só', jogos: [
      j('quem', 'Quem Sou Eu', 'Adivinhe com o celular na testa', 'mood-happy', '2-4', () => import('./quem/QuemSouEu.svelte')),
      j('impostor', 'Impostor', 'Todos com a mesma palavra, menos um', 'spy', '3+', () => import('./grupo/Impostor.svelte')),
      j('mimica', 'Mímica e Desenho', 'Desenhe, imite ou explique sem dizer a palavra', 'brush', '2+', () => import('./grupo/Mimica.svelte')),
      j('termometro', 'Ponto Certo', 'Dê uma dica para achar o ponto certo da escala', 'thermometer', '2+', () => import('./escala/JogoTermometro.svelte')),
      j('dois-eixos', 'Dois Eixos', 'Uma dica que caiba em duas escalas ao mesmo tempo', 'grid-4x4', '2+', () => import('./escala/JogoEixos.svelte')),
      j('pistas-cor', 'Pistas de Cor', 'Uma palavra para achar a cor na grade', 'color-swatch', '3+', () => import('./cores/PistasCor.svelte')),
    ],
  },
  {
    id: 'geografia', icone: 'world', nome: 'Geografia', descricao: 'Países, capitais e bandeiras', jogos: [
      j('pais-distancia', 'País pela Distância', 'Ache o país secreto pelo mapa de calor', 'world', '1', () => import('./geo/Distancia.svelte')),
      j('capitais', 'Capitais e Bandeiras', 'Qual é a capital? De quem é a bandeira?', 'map-pin', '1', () => import('./geo/Capitais.svelte')),
      j('grade-paises', 'Grade de Países', 'Um país para cada par de pistas', 'grid-3x3', '1', () => import('./geo/GradePaises.svelte')),
      j('pais-contorno', 'País pelo Contorno', 'Que país tem esse formato?', 'map', '1', () => import('./geo/Contorno.svelte')),
      j('bandeira-revelada', 'Bandeira Revelada', 'A bandeira aparece aos poucos', 'flag-question', '1', () => import('./geo/BandeiraRevelada.svelte')),
      j('viagem-fronteiras', 'Viagem pelas Fronteiras', 'De um país a outro só por terra', 'route-2', '1', () => import('./geo/Viagem.svelte')),
      j('pais-pistas', 'País pelas Pistas', 'Continente, população, área e distância', 'world-search', '1', () => import('./geo/Pistas.svelte')),
    ],
  },
  {
    id: 'paciencia', icone: 'cards', nome: 'Paciência', descricao: 'Para jogar sozinho, com cartas ou peças', jogos: [
      j('paciencia', 'Paciência', 'A clássica, virando 1 ou 3', 'cards', '1', () => import('./cartas/Paciencia.svelte')),
      j('spider', 'Paciência Spider', 'Com 1, 2 ou 4 naipes', 'spider', '1', () => import('./cartas/Spider.svelte')),
      j('freecell', 'FreeCell', 'Todas abertas e quatro células', 'square', '1', () => import('./cartas/FreeCell.svelte')),
      j('mahjong-paciencia', 'Mahjong Paciência', 'Tire pares de peças livres', 'stack-2', '1', () => import('./cartas/mahjong/Paciencia.svelte')),
    ],
  },
  {
    id: 'cartas', icone: 'cards', nome: 'Cartas e peças', descricao: 'Truco, Canastra, Pôquer, Mahjong e Dominó', jogos: [
      j('mahjong', 'Mahjong', 'Hong Kong, 4 lugares', 'stack-2', '1-4', () => import('./cartas/mahjong/Mahjong.svelte')),
      j('pife', 'Pife', 'Feche três jogos de trinca ou sequência', 'cards', '1-4', () => import('./cartas/pife/Pife.svelte')),
      j('canastra', 'Canastra', 'Em duplas, com morto e canastras', 'cards', '1-4', () => import('./cartas/canastra/Canastra.svelte')),
      j('truco', 'Truco', 'Paulista, mineiro ou gaudério', 'cards', '1-4', () => import('./cartas/truco/Truco.svelte')),
      j('poquer', "Poker Texas Hold'em", 'Duas cartas na mão e cinco na mesa', 'poker-chip', '1-4', () => import('./cartas/poquer/Poquer.svelte')),
      j('poquer-fechado', 'Pôquer Fechado', 'Cinco cartas na mão e uma troca', 'poker-chip', '1-4', () => import('./cartas/fechado/Fechado.svelte')),
      j('vinte-e-um', 'Vinte e Um', 'Chegue perto de 21 sem passar', 'spade', '1', () => import('./cartas/VinteEUm.svelte')),
      j('domino', 'Dominó', 'De 2 a 4, em duplas com 4', 'rectangle-vertical', '1-4', () => import('./domino/Domino.svelte')),
    ],
  },
  {
    id: 'tabuleiro', icone: 'chess-knight', nome: 'Tabuleiro e dados', descricao: 'Para jogar a dois ou contra o computador', jogos: [
      j('quatro', 'Quatro em Linha', 'Alinhe quatro peças primeiro', 'circles', '1-2', () => import('./quatro/Quatro.svelte')),
      j('damas', 'Damas', 'Regra brasileira', 'circle-half-2', '1-2', () => import('./damas/Damas.svelte')),
      j('xadrez', 'Xadrez', 'Contra o computador ou a dois', 'chess-knight', '1-2', () => import('./xadrez/Xadrez.svelte')),
      j('problemas-xadrez', 'Problemas de Xadrez', 'Ache o melhor lance', 'chess-knight', '1', () => import('./problemas-xadrez/Problemas.svelte')),
      j('reversi', 'Reversi', 'Cerque e vire as peças', 'contrast', '1-2', () => import('./reversi/Reversi.svelte')),
      j('velha', 'Jogo da Velha', 'Clássico e 3 × 3 tabuleiros', 'x', '1-2', () => import('./velha/Velha.svelte')),
      j('pontinhos', 'Pontinhos', 'Feche mais caixas', 'grid-dots', '1-2', () => import('./pontinhos/Pontinhos.svelte')),
      j('mancala', 'Mancala', 'Semeie as casas e junte mais sementes', 'circles', '1-2', () => import('./mancala/Mancala.svelte')),
      j('trilha', 'Trilha', 'Forme moinhos e tire peças', 'square-dot', '1-2', () => import('./trilha/Trilha.svelte')),
      j('go', 'Go', '9×9, 13×13 e 19×19', 'circle-dashed', '1-2', () => import('./go/Go.svelte')),
      j('ludo', 'Ludo', 'De 2 a 4 jogadores', 'dice-3', '1-4', () => import('./ludo/Ludo.svelte')),
      j('gamao', 'Gamão', 'Corrida de peças com dois dados', 'dice-5', '1-2', () => import('./gamao/Gamao.svelte')),
      j('ur', 'Jogo Real de Ur', 'Corrida milenar com rosetas', 'rosette', '1-2', () => import('./ur/Ur.svelte')),
      j('naval', 'Batalha Naval', 'Afunde a frota do outro', 'ship', '1-2', () => import('./naval/Naval.svelte')),
      j('general', 'General', 'Cinco dados, dez jogadas', 'dice-5', '1-4', () => import('./dados/General.svelte')),
      j('mentiroso', 'Dado Mentiroso', 'Aposte e blefe com dados escondidos', 'mask', '1-4', () => import('./dados/Mentiroso.svelte')),
    ],
  },
];

export const acharGrupo = (id: string) => GRUPOS.find((g) => g.id === id);
export const grupoDoJogo = (id: string) => GRUPOS.find((g) => g.jogos.some((j) => j.id === idAtual(id)));

export function acharJogo(pedido: string): ItemJogo | undefined {
  const id = idAtual(pedido);
  for (const g of GRUPOS) for (const jogo of g.jogos) if (jogo.id === id) return jogo;
  return undefined;
}

/** Indicação de jogadores: só nos jogos para mais de um (o resto se presume para um jogador). */
export const rotuloJogadores: Record<Jogadores, string> = {
  '1': '',
  '2': '2 jogadores',
  '1-2': '1 ou 2 jogadores',
  '2-4': '2 a 4 jogadores',
  '1-4': '1 a 4 jogadores',
  '2+': '2 ou mais jogadores',
  '3+': '3 ou mais jogadores',
};
