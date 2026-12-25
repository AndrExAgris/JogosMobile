/*
 * Ícones próprios dos jogos sem desenho bom no game-icons.net, no mesmo estilo: viewBox 512,
 * formas preenchidas com currentColor, buracos por fill-rule evenodd. Gera proprio-*.svg em
 * apps/web/src/assets/icones/. Uso: node tools/icones/desenhar.mjs
 */
import { writeFileSync } from 'node:fs';

const dest = new URL('../../apps/web/src/assets/icones/', import.meta.url).pathname;
const n = (v) => Math.round(v * 10) / 10;
/** Retângulo arredondado (sentido horário). */
const ret = (x, y, w, h, r = 0) => r
  ? `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${n(h - 2 * r)}a${r} ${r} 0 0 1 -${r} ${r}h-${n(w - 2 * r)}a${r} ${r} 0 0 1 -${r} -${r}v-${n(h - 2 * r)}a${r} ${r} 0 0 1 ${r} -${r}z`
  : `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h-${n(w)}z`;
const circ = (cx, cy, r) => `M${n(cx - r)} ${n(cy)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 -${2 * r} 0z`;
/** Moldura: retângulo menos o de dentro (precisa de evenodd). */
const moldura = (x, y, w, h, r, e) => ret(x, y, w, h, r) + ret(x + e, y + e, w - 2 * e, h - 2 * e, Math.max(0, r - e));
const anel = (cx, cy, r, e) => circ(cx, cy, r) + circ(cx, cy, r - e);
const svg = (d) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" fill-rule="evenodd" d="${d}"/></svg>\n`;

const icones = {};

// Sudoku: 3 × 3 caixas; algumas cheias, outras só com a borda.
{
  let d = '';
  const cheias = [0, 4, 5, 8];
  for (let k = 0; k < 9; k++) {
    const x = 40 + (k % 3) * 150, y = 40 + Math.floor(k / 3) * 150;
    d += cheias.includes(k) ? ret(x, y, 132, 132, 22) : moldura(x, y, 132, 132, 22, 26);
  }
  icones.sudoku = d;
}
// Nonograma: grade 5 × 5 com um coração desenhado e as pistas em barras no alto e à esquerda.
{
  let d = '';
  const mapa = ['01010', '11111', '11111', '01110', '00100'];
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
    const px = 152 + x * 68, py = 152 + y * 68;
    d += mapa[y][x] === '1' ? ret(px, py, 60, 60, 10) : ret(px + 22, py + 22, 16, 16, 4);
  }
  for (let k = 0; k < 5; k++) {
    const h = [60, 100, 80, 100, 60][k];
    d += ret(152 + k * 68 + 14, 132 - h, 32, h, 12);
    const w = [60, 100, 100, 80, 44][k];
    d += ret(132 - w, 152 + k * 68 + 14, w, 32, 12);
  }
  icones.nonograma = d;
}
// Sumplete: casas mantidas (círculos cheios) e riscadas (anéis com barra), e a barra da soma.
{
  let d = '';
  const tipo = ['c', 'x', 'c', 'x', 'c', 'c', 'c', 'c', 'x'];
  tipo.forEach((t, k) => {
    const cx = 96 + (k % 3) * 130, cy = 96 + Math.floor(k / 3) * 130;
    d += t === 'c' ? circ(cx, cy, 52) : anel(cx, cy, 52, 18) + ret(cx - 50, cy - 9, 100, 18, 9);
  });
  d += ret(424, 44, 48, 368, 20) + ret(44, 428, 360, 44, 20);
  icones.sumplete = d;
}
// Termo: duas fileiras de cinco letras; as acertadas cheias, as outras só com a borda.
{
  let d = '';
  const linhas = ['10010', '11011'];
  linhas.forEach((l, y) => [...l].forEach((c, x) => {
    const px = 26 + x * 94, py = 140 + y * 128;
    d += c === '1' ? ret(px, py, 84, 104, 16) : moldura(px, py, 84, 104, 16, 18);
  }));
  icones.termo = d;
}
// Mahjong Paciência: peças em pirâmide, com folga entre elas (formas da mesma cor se fundiriam).
{
  const peca = (x, y) => ret(x, y, 124, 170, 22) + anel(x + 62, y + 85, 36, 14) + circ(x + 62, y + 85, 12);
  icones['mahjong-paciencia'] = [peca(52, 286), peca(194, 286), peca(336, 286), peca(123, 92), peca(265, 92)];
}
// Mahjong: uma peça grande com cinco círculos (como o 5 de círculos) e a espessura embaixo, separada.
{
  let face = '';
  for (const [x, y] of [[190, 120], [322, 120], [256, 226], [190, 332], [322, 332]]) face += anel(x, y, 46, 16) + circ(x, y, 13);
  icones.mahjong = [ret(106, 22, 300, 412, 44) + face, `M106 448h300v4a38 38 0 0 1 -38 38h-224a38 38 0 0 1 -38 -38z`];
}
// Quatro em Linha: painel com furos, alguns com peça.
{
  let d = ret(28, 60, 456, 392, 40);
  const cheias = new Set([9, 13, 14, 10, 15]);
  for (let k = 0; k < 16; k++) {
    const cx = 108 + (k % 4) * 98, cy = 140 + Math.floor(k / 4) * 78 + 18;
    d += circ(cx, cy, 34);
    if (cheias.has(k)) d += circ(cx, cy, 24);
  }
  icones.quatro = d;
}
// Damas: pedra vista de cima, com os sulcos em anel.
{
  icones.damas = circ(256, 256, 216) + circ(256, 256, 180) + circ(256, 256, 156) + circ(256, 256, 124) + circ(256, 256, 70);
}
// Reversi: uma peça inteira e outra virando (metade cheia).
{
  icones.reversi = anel(170, 300, 132, 26) + circ(170, 300, 80) + anel(350, 196, 132, 26) + `M350 116a80 80 0 0 0 0 160z`;
}
// Go: linhas grossas da grade e três pedras (duas cheias, uma clara com borda).
{
  let d = '';
  for (let k = 0; k < 4; k++) { d += ret(60, 76 + k * 120 - 10, 392, 20); }
  const linhasV = [];
  for (let k = 0; k < 4; k++) linhasV.push(ret(76 + k * 120 - 10, 60, 20, 392));
  icones.go = [d, ...linhasV, circ(196, 196, 64), circ(316, 316, 64), anel(316, 196, 64, 22)];
}
// Pontinhos: grade de pontos, riscos grossos entre eles e uma caixa fechada cheia.
{
  const p = [96, 256, 416];
  let pontos = '';
  for (const y of p) for (const x of p) pontos += circ(x, y, 34);
  const riscos = [ret(96, 82, 320, 28, 14), ret(82, 96, 28, 160, 14), ret(242, 96, 28, 320, 14), ret(256, 402, 160, 28, 14)];
  icones.pontinhos = [ret(110, 110, 132, 132, 8), pontos, ...riscos];
}
// Trilha: três quadrados concêntricos ligados no meio de cada lado, com pedras.
{
  const e = 22;
  const quad = [moldura(40, 40, 432, 432, 10, e), moldura(110, 110, 292, 292, 8, e), moldura(180, 180, 152, 152, 6, e)];
  const ligacoes = [ret(245, 40, e, 162), ret(245, 310, e, 162), ret(40, 245, 162, e), ret(310, 245, 162, e)];
  icones.trilha = [...quad, ...ligacoes, circ(51, 51, 40), circ(256, 121, 40), circ(461, 461, 40)];
}

/** Traço grosso de (x1, y1) a (x2, y2), como polígono. */
const linha = (x1, y1, x2, y2, e) => {
  const c = Math.hypot(x2 - x1, y2 - y1), nx = (-(y2 - y1) / c) * (e / 2), ny = ((x2 - x1) / c) * (e / 2);
  return `M${n(x1 + nx)} ${n(y1 + ny)}L${n(x2 + nx)} ${n(y2 + ny)}L${n(x2 - nx)} ${n(y2 - ny)}L${n(x1 - nx)} ${n(y1 - ny)}z`;
};
// Forca: base, poste, travessa, corda e o boneco.
icones.forca = [
  ret(50, 446, 250, 34, 12), ret(104, 36, 36, 430, 12), ret(104, 36, 300, 34, 12), linha(122, 140, 210, 52, 26),
  ret(354, 50, 16, 80, 6), anel(362, 176, 48, 20), ret(352, 222, 20, 120, 8),
  linha(362, 250, 300, 312, 20), linha(362, 250, 424, 312, 20), linha(362, 336, 312, 420, 20), linha(362, 336, 412, 420, 20),
];
// Slitherlink: grade de pontos e um laço grosso passando por eles.
{
  const p = (i) => 76 + i * 120;
  const d = [];
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) d.push(circ(p(x), p(y), 16));
  const laco = [[0, 0], [2, 0], [2, 1], [3, 1], [3, 3], [1, 3], [1, 2], [0, 2], [0, 0]];
  for (let k = 0; k + 1 < laco.length; k++) {
    const [a, b] = laco[k], [c, e] = laco[k + 1];
    d.push(a === c ? ret(p(a) - 14, Math.min(p(b), p(e)) - 14, 28, Math.abs(p(e) - p(b)) + 28, 14) : ret(Math.min(p(a), p(c)) - 14, p(b) - 14, Math.abs(p(c) - p(a)) + 28, 28, 14));
  }
  icones.slitherlink = d;
}

// Memória em Cores: o brinquedo de quatro botões (Genius), um círculo em quatro partes com o botão no
// meio. As partes têm tons diferentes (opacidade), já que o ícone é de uma cor só.
{
  const setor = (a0, a1, R, r, folga) => {
    const dR = Math.asin(folga / 2 / R), dr = Math.asin(folga / 2 / r);
    const p = (ang, raio) => `${n(256 + raio * Math.cos(ang))} ${n(256 + raio * Math.sin(ang))}`;
    return `M${p(a0 + dR, R)}A${R} ${R} 0 0 1 ${p(a1 - dR, R)}L${p(a1 - dr, r)}A${r} ${r} 0 0 0 ${p(a0 + dr, r)}z`;
  };
  const q = Math.PI / 2;
  icones.sequencia = [0, 1, 2, 3].map((k) => ({ d: setor(-Math.PI + k * q, -Math.PI + (k + 1) * q, 232, 92, 26), opacidade: [1, 0.7, 1, 0.7][k] }));
  icones.sequencia.push({ d: circ(256, 256, 62) });
}
// Roda de Letras: letras em roda (as escolhidas cheias, as outras só a borda) e o traço do dedo ligando as escolhidas.
{
  const pos = (k) => [256 + 150 * Math.cos(-Math.PI / 2 + (k * 2 * Math.PI) / 6), 256 + 150 * Math.sin(-Math.PI / 2 + (k * 2 * Math.PI) / 6)];
  const escolhidas = [5, 0, 2];
  const d = [anel(256, 256, 250, 22)];
  for (let k = 0; k < 6; k++) { const [x, y] = pos(k); d.push(escolhidas.includes(k) ? circ(x, y, 52) : anel(x, y, 52, 18)); }
  for (let k = 0; k + 1 < escolhidas.length; k++) { const [a, b] = pos(escolhidas[k]), [c, e] = pos(escolhidas[k + 1]); d.push(linha(a, b, c, e, 30)); }
  icones.roda = d;
}
// Jogo Real de Ur: o tabuleiro de 20 casas (duas fileiras de 4 + 2 dos lados e a do meio inteira), com as
// rosetas, e dois dados em pirâmide embaixo.
{
  const t = 58, f = 4;
  const x0 = (512 - 8 * t) / 2, y0 = 110;
  const d = [];
  const rosetas = ['0,0', '0,6', '1,3', '2,0', '2,6'];
  for (let l = 0; l < 3; l++) for (let c = 0; c < 8; c++) {
    if (l !== 1 && (c === 4 || c === 5)) continue;
    const x = x0 + c * t + f, y = y0 + l * t + f, w = t - 2 * f;
    d.push(rosetas.includes(`${l},${c}`) ? moldura(x, y, w, w, 8, 9) + circ(x + w / 2, y + w / 2, 11) : ret(x, y, w, w, 8));
  }
  const piramide = (cx, base, larg, alt) => `M${n(cx)} ${n(base - alt)}L${n(cx + larg / 2)} ${n(base)}L${n(cx - larg / 2)} ${n(base)}z`;
  d.push(piramide(196, 456, 110, 96), piramide(316, 456, 110, 96));
  icones.ur = d;
}

// Torre de Hanói: base, três hastes e a torre de discos na primeira, com um disco já na última.
{
  const d = [ret(16, 432, 480, 44, 14)];
  for (const x of [112, 284, 420]) d.push(ret(x - 15, 96, 30, 340, 12));
  const discos = [[112, 196, 370], [112, 152, 310], [112, 108, 250], [420, 140, 370]];
  for (const [cx, w, y] of discos) d.push(ret(cx - w / 2, y, w, 54, 16));
  icones.hanoi = d;
}

// Caça-palavras: grade 4 × 4 de letras (quadradinhos); a palavra achada na segunda linha fica cheia
// e cercada por uma cápsula, as outras letras em tom mais claro.
{
  const d = [];
  const outras = [];
  for (let l = 0; l < 4; l++) for (let c = 0; c < 4; c++) {
    const x = 70 + c * 104, y = 70 + l * 104;
    if (l === 1) d.push(ret(x, y, 60, 60, 12));
    else outras.push(ret(x + 8, y + 8, 44, 44, 10));
  }
  d.push(moldura(36, 148, 440, 112, 56, 20));
  d.push({ d: outras.join(''), opacidade: 0.5 });
  icones.caca = d;
}

// 15 deslizante: grade 3 × 3 com o canto vazio e a peça de baixo a caminho dele.
{
  let d = '';
  for (let k = 0; k < 8; k++) {
    const x = 40 + (k % 3) * 150 + (k === 7 ? 62 : 0), y = 40 + Math.floor(k / 3) * 150;
    d += k % 2 ? moldura(x, y, 132, 132, 22, 28) : ret(x, y, 132, 132, 22);
  }
  icones.deslizante = d;
}

// Código da Cor: o jogo da velha do hexadecimal (#) e, embaixo, três amostras de cor.
{
  const e = 44;
  icones['codigo-cor'] = [
    linha(206, 40, 166, 330, e), linha(346, 40, 306, 330, e), ret(96, 112, 330, e, 14), ret(86, 214, 330, e, 14),
    ret(70, 384, 112, 88, 20), moldura(200, 384, 112, 88, 20, 24), ret(330, 384, 112, 88, 20),
  ];
}

// Grade de Países: as pistas no alto e à esquerda, e bandeiras em algumas casas da grade 3 × 3.
{
  const d = [];
  for (let k = 0; k < 3; k++) d.push(ret(164 + k * 112, 48, 92, 40, 14), ret(48, 164 + k * 112, 40, 92, 14));
  for (let k = 0; k < 9; k++) {
    const x = 152 + (k % 3) * 112 + 8, y = 152 + Math.floor(k / 3) * 112 + 8;
    if (k === 0 || k === 5) d.push(ret(x, y, 100, 28, 6) + ret(x, y + 72, 100, 28, 6));
    else if (k === 4) d.push(moldura(x, y, 100, 100, 12, 14) + circ(x + 50, y + 50, 22));
    else if (k === 6) d.push(ret(x, y, 28, 100, 6) + ret(x + 72, y, 28, 100, 6));
    else d.push(moldura(x, y, 100, 100, 12, 14));
  }
  icones['grade-paises'] = d;
}

// Mancala: o tabuleiro deitado, com os dois depósitos nas pontas, as casas em duas fileiras e sementes.
{
  let d = ret(16, 120, 480, 272, 90) + ret(44, 168, 64, 176, 32) + ret(404, 168, 64, 176, 32);
  for (let k = 0; k < 6; k++) {
    const cx = 172 + (k % 3) * 84, cy = 194 + Math.floor(k / 3) * 124;
    d += circ(cx, cy, 34);
    if (k !== 1) d += circ(cx - 11, cy + 6, 11) + circ(cx + 12, cy - 6, 11);
  }
  icones.mancala = [d, circ(76, 300, 15) + circ(76, 262, 15) + circ(436, 300, 15)];
}

// Problemas de xadrez: um pedaço do tabuleiro com a casa do lance marcada por um alvo.
{
  let d = moldura(32, 32, 448, 448, 40, 24);
  for (let l = 0; l < 4; l++) for (let c = 0; c < 4; c++) if ((l + c) % 2 === 0 && !(l === 1 && c === 1)) d += ret(56 + c * 100, 56 + l * 100, 100, 100);
  icones['problemas-xadrez'] = [d, anel(206, 206, 72, 22) + circ(206, 206, 24)];
}

for (const [nome, d] of Object.entries(icones)) {
  const caminhos = (Array.isArray(d) ? d.filter(Boolean) : [d]).map((c) => (typeof c === 'string' ? { d: c } : c));
  const corpo = caminhos.map((c) => `<path fill="currentColor"${c.opacidade && c.opacidade !== 1 ? ` fill-opacity="${c.opacidade}"` : ''} fill-rule="evenodd" d="${c.d}"/>`).join('');
  writeFileSync(`${dest}proprio-${nome}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${corpo}</svg>\n`);
}
void svg;
console.log(Object.keys(icones).length, 'ícones');
