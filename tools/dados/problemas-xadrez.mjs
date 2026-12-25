// Recorte do banco de problemas do Lichess (CC0, https://database.lichess.org/#puzzles) para o jogo
// Problemas de Xadrez: data/xadrez/problemas.txt, uma linha por problema (id;fen;lances;nota).
// Lê o CSV pela entrada, numa passada, sem guardar o arquivo inteiro:
//   zstd -dc lichess_db_puzzle.csv.zst | node tools/dados/problemas-xadrez.mjs
// Fica com problemas bem avaliados, com nota firme e muito jogados, em partes iguais por faixa de 100 pontos,
// e confere cada sequência com as regras do próprio app.
import { createInterface } from 'node:readline';
import { writeFileSync } from 'node:fs';
import { criarAleatorio } from '../../packages/contrato/src/aleatorio.ts';
import { FAIXAS, avancar, iniciar, resolvido } from '../../packages/nucleo-tabuleiro/src/problemas/index.ts';

const POR_NIVEL = 1500;
const DESTINO = new URL('../../data/xadrez/problemas.txt', import.meta.url);
const rnd = criarAleatorio('problemas-xadrez-2026');
/** Amostra de tamanho fixo de cada faixa de 100 pontos (reservatório). */
const faixas = new Map();
for (const [de, ate] of Object.values(FAIXAS)) for (let n = de; n < ate; n += 100) faixas.set(n, { cota: Math.ceil((POR_NIVEL * 100) / (ate - de)), vistos: 0, lista: [] });

let lidos = 0;
for await (const linha of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  const [id, fen, lances, nota, desvio, popularidade, jogadas] = linha.split(',');
  const n = Number(nota);
  const f = faixas.get(Math.floor(n / 100) * 100);
  lidos++;
  if (!f || Number(desvio) > 85 || Number(popularidade) < 90 || Number(jogadas) < 1000) continue;
  const qtd = lances.split(' ').length;
  // Até 4 lances de quem resolve; no Fácil, até 2.
  if (qtd > (n < FAIXAS.facil[1] ? 4 : 8)) continue;
  f.vistos++;
  const p = { id, fen, lances: lances.split(' '), nota: n };
  if (f.lista.length < f.cota) f.lista.push(p);
  else { const k = rnd.inteiro(f.vistos); if (k < f.cota) f.lista[k] = p; }
}

let ruins = 0;
const bons = [...faixas.values()].flatMap((f) => f.lista).filter((p) => {
  try {
    let e = iniciar(p);
    while (!resolvido(p, e)) { const n = avancar(p, e); if (n === e) { ruins++; return false; } e = n; }
    return true;
  } catch { ruins++; return false; }
});
bons.sort((a, b) => a.nota - b.nota || (a.id < b.id ? -1 : 1));
writeFileSync(DESTINO, bons.map((p) => `${p.id};${p.fen};${p.lances.join(' ')};${p.nota}`).join('\n') + '\n');
console.log(`${lidos} lidos, ${bons.length} guardados, ${ruins} recusados`);
for (const [n, f] of faixas) console.log(n, f.vistos, f.lista.length);
