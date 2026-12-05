/*
 * Copia os ícones do game-icons.net (CC BY 3.0) usados no app para apps/web/src/assets/icones/,
 * sem o quadrado de fundo e com fill="currentColor", e gera a lista de autores para os créditos.
 * Uso: git clone --depth 1 https://github.com/game-icons/icons /tmp/game-icons
 *      node tools/icones/importar.mjs /tmp/game-icons
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const USADOS = [
  // Jogos
  'land-mine', 'sherlock-holmes', 'old-lantern', 'camping-tent', 'stone-bridge', 'queen-crown', 'path-distance', 'light-bulb',
  'stone-block', 'calculator', 'cubes', 'marbles', 'test-tubes', 'race-car', 'arrow-cluster', 'knot', 'spinning-wheel', 'quill-ink',
  'talk', 'money-stack', 'clapperboard', 'palette', 'id-card', 'spy', 'drama-masks', 'stop-sign', 'radar-sweep', 'position-marker',
  'south-america', 'flying-flag', 'flag-objective', 'treasure-map', 'magnifying-glass', 'card-pickup', 'spider-alt', 'card-exchange',
  'card-play', 'poker-hand', 'ace', 'chess-knight', 'tic-tac-toe', 'pawn', 'backgammon', 'battleship', 'domino-tiles', 'rolling-dices',
  'rolling-dice-cup', 'snake', 'brick-wall', 'mayan-pyramid', 'secret-book', 'stairs-goal', 'card-draw', 'card-pick',
  // Categorias
  'brain', 'abacus', 'jigsaw-piece', 'open-book', 'graduate-cap', 'three-friends', 'world', 'card-joker', 'card-random', 'chess-queen',
];

const origem = process.argv[2];
if (!origem) { console.error('Informe a pasta do repositório game-icons/icons.'); process.exit(1); }
const destino = new URL('../../apps/web/src/assets/icones/', import.meta.url).pathname;
mkdirSync(destino, { recursive: true });

const autores = {};
for (const autor of readdirSync(origem, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.'))) {
  for (const f of readdirSync(join(origem, autor.name))) autores[f.replace(/\.svg$/, '')] ??= autor.name;
}
const porAutor = {};
for (const nome of USADOS) {
  const autor = autores[nome];
  if (!autor) throw new Error(`Ícone não encontrado: ${nome}`);
  let svg = readFileSync(join(origem, autor, `${nome}.svg`), 'utf8');
  svg = svg.replace('<path d="M0 0h512v512H0z"/>', '').replace(/fill="#fff"/g, 'fill="currentColor"').trim();
  if (/<script|href=/i.test(svg)) throw new Error(`Conteúdo inesperado em ${nome}`);
  writeFileSync(join(destino, `${nome}.svg`), `${svg}\n`);
  (porAutor[autor] ??= []).push(nome);
}
writeFileSync(join(destino, 'AUTORES.json'), `${JSON.stringify(porAutor, null, 2)}\n`);
console.log(Object.entries(porAutor).map(([a, l]) => `${a}: ${l.length}`).join('\n'));
