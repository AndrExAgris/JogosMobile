/**
 * Ícones dos jogos e das categorias: game-icons.net (CC BY 3.0, autores em assets/icones/AUTORES.json
 * e no CREDITS.md) e os próprios (proprio-*.svg, desenhados por tools/icones/desenhar.mjs).
 * Todos com fill="currentColor", importados como texto para herdar a cor do quadro.
 */
const svgs = import.meta.glob('../assets/icones/*.svg', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
const porNome: Record<string, string> = Object.fromEntries(Object.entries(svgs).map(([k, v]) => [k.split('/').pop()!.replace(/\.svg$/, ''), v]));

export const ICONE_JOGO: Record<string, string> = {
  minas: 'land-mine', nonograma: 'proprio-nonograma', charada: 'sherlock-holmes', akari: 'old-lantern', tendas: 'camping-tent',
  pontes: 'stone-bridge', rainhas: 'queen-crown', ligue: 'path-distance', luzes: 'light-bulb', sudoku: 'proprio-sudoku',
  sumplete: 'proprio-sumplete', '2048': 'stone-block', conta: 'calculator', blocos: 'cubes', 'resta-um': 'marbles',
  separe: 'test-tubes', rush: 'race-car', setas: 'arrow-cluster', desembaraco: 'knot', hanoi: 'proprio-hanoi', deslizante: 'proprio-deslizante', tijolos: 'brick-wall', cobrinha: 'snake', despenca: 't-brick', 'cidade-dorme': 'night-sleep', termo: 'proprio-termo', forca: 'proprio-forca', escada: 'stairs-goal', caca: 'proprio-caca', criptograma: 'secret-book', 'codigo-cor': 'proprio-codigo-cor', slitherlink: 'proprio-slitherlink',
  roda: 'proprio-roda', cruzadas: 'quill-ink', perguntas: 'talk', milhao: 'money-stack', filme: 'clapperboard',
  sequencia: 'proprio-sequencia', quem: 'id-card', impostor: 'spy', mimica: 'drama-masks',
  'pais-distancia': 'radar-sweep', capitais: 'position-marker', 'grade-paises': 'proprio-grade-paises', 'pais-contorno': 'south-america',
  'bandeira-revelada': 'flying-flag', 'viagem-fronteiras': 'treasure-map', 'pais-pistas': 'magnifying-glass',
  paciencia: 'card-pickup', spider: 'spider-alt', freecell: 'card-exchange', 'mahjong-paciencia': 'proprio-mahjong-paciencia',
  mahjong: 'proprio-mahjong', truco: 'card-play', pife: 'card-draw', canastra: 'card-pick', poquer: 'poker-hand', 'poquer-fechado': 'poker-hand', 'vinte-e-um': 'ace',
  quatro: 'proprio-quatro', damas: 'proprio-damas', xadrez: 'chess-knight', 'problemas-xadrez': 'proprio-problemas-xadrez', reversi: 'proprio-reversi', velha: 'tic-tac-toe',
  pontinhos: 'proprio-pontinhos', trilha: 'proprio-trilha', mancala: 'proprio-mancala', go: 'proprio-go', ludo: 'pawn', ur: 'proprio-ur', gamao: 'backgammon',
  naval: 'battleship', domino: 'domino-tiles', general: 'rolling-dices', mentiroso: 'rolling-dice-cup',
  quiz: 'talk',
};

export const ICONE_CATEGORIA: Record<string, string> = {
  logica: 'brain', numeros: 'abacus', encaixar: 'jigsaw-piece', palavras: 'open-book', conhecimento: 'graduate-cap',
  grupo: 'three-friends', geografia: 'world', paciencia: 'card-random', cartas: 'card-joker', tabuleiro: 'chess-queen', arcade: 'joystick',
};

/** Cor fixa de cada categoria: o id de uma família do Open Design 2.0 (data-categoria). Grafite e aço ficam de fora, somem no fundo escuro. */
export const COR_CATEGORIA: Record<string, string> = {
  logica: 'abyssal', numeros: 'teal', encaixar: 'emerald', palavras: 'plum', conhecimento: 'violet',
  grupo: 'wine', geografia: 'fern', paciencia: 'teal', cartas: 'copper', tabuleiro: 'orange', arcade: 'gold',
};

export const svgIcone = (nome: string | undefined) => (nome ? porNome[nome] ?? '' : '');
