// Monta data/conexoes/quebra-cabecas.json a partir de tools/dados/conexoes/categorias.txt.
// Cada quebra-cabeça: 4 categorias de níveis diferentes quando possível, 4 palavras de cada. Só entra se:
//  - houver exatamente UMA forma de dividir as 16 palavras em 4 grupos de 4 que caibam numa categoria do
//    banco (todas as categorias, não só as 4 escolhidas; as de regra são aplicadas a todas as palavras;
//    as palavras com "?" contam como da categoria);
//  - houver um par de categorias parecidas (22/12/2026): duas das quatro que dividem pelo menos 2 palavras
//    nas listas, e com pelo menos 2 das 16 palavras de uma que também caberiam na outra (pela lista, com
//    ou sem "?"), para confundir de propósito;
//  - houver pelo menos 3 armadilhas: palavra que também cabe em outra das categorias do quebra-cabeça,
//    ou categoria de fora com 4 ou mais palavras entre as 16 (um grupo falso).
// Os que já estão em data/conexoes/quebra-cabecas.json e continuam valendo ficam no mesmo índice.
// Uso: node tools/dados/conexoes.mjs [quantidade=160]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const RAIZ = new URL('../../', import.meta.url);
const QTD = Number(process.argv[2] ?? 160);
const norm = (w) => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// Palavras comuns (teclado do Android, AOSP, Apache 2.0), para as regras de jogo de palavras.
const LISTA = new URL('tools/dados/.cache/pt_BR_wordlist.combined.gz', RAIZ);
if (!existsSync(LISTA)) throw new Error('Falta tools/dados/.cache/pt_BR_wordlist.combined.gz (veja tools/dados/palavras).');
const dic = new Set();
for (const l of gunzipSync(readFileSync(LISTA)).toString('utf8').split('\n')) {
  const m = /word=([^,]+),f=(\d+)/.exec(l);
  if (m && Number(m[2]) >= 60 && m[1].length >= 2 && m[1] === m[1].toLowerCase()) dic.add(norm(m[1]));
}
const ANIMAIS = ['rato', 'rata', 'gato', 'pato', 'anta', 'ema', 'galo', 'mula', 'lula', 'urso', 'lobo', 'mico', 'sapo', 'boi', 'peru', 'vaca', 'foca', 'cobra', 'tatu', 'onca', 'leao', 'cao', 'bode', 'puma', 'polvo', 'porco', 'cabra', 'burro', 'tigre', 'zebra', 'lince', 'gamo', 'ra', 'arara', 'coruja', 'cisne', 'pombo', 'pomba', 'grilo', 'besouro', 'aranha', 'tubarao', 'baleia', 'camelo', 'lagarto', 'macaco'];
const REGRAS = {
  'sem-primeira': (w) => !w.includes(' ') && w.length >= 3 && dic.has(w.slice(1)),
  'troca-p': (w) => !w.includes(' ') && w[0] !== 'p' && dic.has('p' + w.slice(1)),
  nota: (w) => /^(do|re|mi|fa|sol|la|si)/.test(w),
  reverso: (w) => { const r = [...w].reverse().join(''); return !w.includes(' ') && r !== w && dic.has(r); },
  palindromo: (w) => !w.includes(' ') && w.length >= 3 && [...w].reverse().join('') === w,
  'fim-animal': (w) => ANIMAIS.some((a) => w.length > a.length + 1 && w.endsWith(a)),
};

const linhas = readFileSync(new URL('tools/dados/conexoes/categorias.txt', RAIZ), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#'));
const cats = [];
for (let i = 0; i < linhas.length; i += 2) {
  const [nivel, nome, regra] = linhas[i].split('|');
  const todas = linhas[i + 1].split(',').map((w) => w.trim()).filter(Boolean);
  // "Palavra?" cabe só em parte: conta para a solução única, mas não é sorteada como resposta.
  const palavras = todas.filter((w) => !w.endsWith('?'));
  cats.push({ nivel: Number(nivel), nome, regra, palavras, conj: new Set(todas.map((w) => norm(w.replace(/\?$/, '')))) });
}
const pertence = (c, w) => c.conj.has(w) || (c.regra ? REGRAS[c.regra](w) : false);

// Categorias parecidas: dividem pelo menos 2 palavras nas listas (com ou sem "?").
const parecidas = (a, b) => a !== b && [...a.conj].filter((w) => b.conj.has(w)).length >= 2;
/** Palavras do grupo `g` que também cabem, pela lista, na categoria `b`. */
const cruzadas = (g, b) => g.filter((w) => b.conj.has(norm(w)));
/** Os pares parecidos do quebra-cabeça com pelo menos 2 palavras que confundem entre eles. */
function paresParecidos(cs, grupos) {
  const r = [];
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    if (parecidas(cs[i], cs[j]) && cruzadas(grupos[i], cs[j]).length + cruzadas(grupos[j], cs[i]).length >= 2) r.push([i, j]);
  }
  return r;
}
const PARES = [];
for (let i = 0; i < cats.length; i++) for (let j = i + 1; j < cats.length; j++) if (parecidas(cats[i], cats[j])) PARES.push([cats[i], cats[j]]);

// Aleatório com semente (mulberry32), para o resultado ser o mesmo a cada execução.
let s = 20261213;
const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const sortear = (xs, n) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
const comb4 = (xs) => { const r = []; for (let a = 0; a < xs.length; a++) for (let b = a + 1; b < xs.length; b++) for (let c = b + 1; c < xs.length; c++) for (let d = c + 1; d < xs.length; d++) r.push([xs[a], xs[b], xs[c], xs[d]]); return r; };

/** Quantas divisões das 16 palavras (índices 0..15) em 4 grupos válidos (para no 2). */
function divisoes(ws) {
  const grupos = new Set();
  for (const c of cats) {
    const dentro = ws.map((w, i) => (pertence(c, w) ? i : -1)).filter((i) => i >= 0);
    if (dentro.length >= 4) for (const g of comb4(dentro)) grupos.add(g.reduce((m, i) => m | (1 << i), 0));
  }
  const lista = [...grupos];
  let n = 0;
  const busca = (usado) => {
    if (n > 1) return;
    if (usado === 0xffff) { n++; return; }
    let primeiro = 0; while (usado & (1 << primeiro)) primeiro++;
    for (const g of lista) if (g & (1 << primeiro) && !(g & usado)) busca(usado | g);
  };
  busca(0);
  return n;
}

/** Armadilhas: palavras que cabem em outra categoria do quebra-cabeça + categorias de fora com 4 ou mais palavras. */
function armadilhas(escolhidas, grupos) {
  const todas = grupos.flat().map(norm);
  let arm = 0;
  grupos.forEach((g, k) => g.forEach((w) => { if (escolhidas.some((o, j) => j !== k && pertence(o, norm(w)))) arm++; }));
  for (const c of cats) if (!escolhidas.includes(c) && todas.filter((w) => pertence(c, w)).length >= 4) arm++;
  return arm;
}

const porNivel = [1, 2, 3, 4].map((n) => cats.filter((c) => c.nivel === n));
const ARQUIVO = new URL('data/conexoes/quebra-cabecas.json', RAIZ);
const chaveDe = (grupos) => grupos.map((g) => g.map(norm).sort().join(',')).sort().join('|');
// Os quebra-cabeças já publicados ficam no mesmo lugar enquanto valerem com as categorias de agora
// (cada palavra é resposta certa da sua categoria e a solução segue única); só os outros são sorteados de novo.
const antigos = existsSync(ARQUIVO) ? JSON.parse(readFileSync(ARQUIVO, 'utf8')) : [];
const saida = Array.from({ length: QTD }, () => null), vistos = new Set();
const usoCat = new Map();
let mantidos = 0;
antigos.slice(0, QTD).forEach((q, i) => {
  const cs = q.map((g) => cats.find((c) => c.nome === g.nome));
  if (cs.some((c, k) => !c || !q[k].palavras.every((w) => c.palavras.includes(w)))) return;
  if (divisoes(q.flatMap((g) => g.palavras).map(norm)) !== 1) return;
  if (!paresParecidos(cs, q.map((g) => g.palavras)).length || armadilhas(cs, q.map((g) => g.palavras)) < 3) return;
  saida[i] = { grupos: q, armadilhas: 0 };
  vistos.add(chaveDe(q.map((g) => g.palavras)));
  cs.forEach((c) => usoCat.set(c, (usoCat.get(c) ?? 0) + 1));
  mantidos++;
});
let tentativas = 0;
while (saida.some((x) => !x) && tentativas < 400000) {
  tentativas++;
  // Primeiro um par de categorias parecidas (os menos usados antes); depois as outras duas, de níveis
  // que faltam (às vezes repetindo um nível, para variar).
  const par = [...PARES].sort((a, b) => (usoCat.get(a[0]) ?? 0) + (usoCat.get(a[1]) ?? 0) - (usoCat.get(b[0]) ?? 0) - (usoCat.get(b[1]) ?? 0) + (rnd() - 0.5) * 8)[0];
  const escolhidas = rnd() < 0.5 ? [...par] : [par[1], par[0]];
  const faltam = [1, 2, 3, 4].filter((n) => !escolhidas.some((c) => c.nivel === n));
  for (const n of sortear(faltam, 2)) {
    const op = porNivel[n - 1].filter((c) => !escolhidas.includes(c)).sort((a, b) => (usoCat.get(a) ?? 0) - (usoCat.get(b) ?? 0) + (rnd() - 0.5) * 6);
    escolhidas.push(op[0]);
  }
  // Palavras: no par parecido, uma ou duas de cada lado que caberiam no outro (quando há); nos
  // outros grupos, até 2 que também cabem em outra escolhida (armadilha).
  const grupos = [];
  const usadas = new Set();
  let ok = true;
  for (const [k, c] of escolhidas.entries()) {
    const livres = c.palavras.filter((w) => !usadas.has(norm(w)));
    const outra = k === 0 ? escolhidas[1] : k === 1 ? escolhidas[0] : null;
    const doPar = outra ? livres.filter((w) => outra.conj.has(norm(w))) : [];
    const arms = livres.filter((w) => !doPar.includes(w) && escolhidas.some((o) => o !== c && pertence(o, norm(w))));
    const limpas = livres.filter((w) => !doPar.includes(w) && !arms.includes(w));
    const nPar = Math.min(doPar.length, rnd() < 0.4 ? 2 : 1);
    const nArm = Math.min(arms.length, 3 - nPar, rnd() < 0.5 ? 1 : rnd() < 0.5 ? 2 : 0);
    const g = [...sortear(doPar, nPar), ...sortear(arms, nArm)];
    g.push(...sortear(limpas, 4 - g.length));
    if (g.length < 4) { ok = false; break; }
    g.forEach((w) => usadas.add(norm(w)));
    grupos.push(g);
  }
  if (!ok) continue;
  const ws = grupos.flat().map(norm);
  if (new Set(ws).size !== 16) continue;
  if (!paresParecidos(escolhidas, grupos).length) continue;
  const arm = armadilhas(escolhidas, grupos);
  if (arm < 3) continue;
  if (divisoes(ws) !== 1) continue;
  const chave = chaveDe(grupos);
  if (vistos.has(chave)) continue;
  vistos.add(chave);
  escolhidas.forEach((c) => usoCat.set(c, (usoCat.get(c) ?? 0) + 1));
  // Cor pela ordem de dificuldade dentro do quebra-cabeça (1 amarelo ... 4 roxo).
  const ordem = escolhidas.map((c, i) => ({ c, g: grupos[i] })).sort((a, b) => a.c.nivel - b.c.nivel);
  saida[saida.indexOf(null)] = { grupos: ordem.map(({ c, g }, i) => ({ nome: c.nome, cor: i + 1, palavras: g })), armadilhas: arm, novo: true };
}
mkdirSync(new URL('data/conexoes/', RAIZ), { recursive: true });
writeFileSync(ARQUIVO, JSON.stringify(saida.map(({ grupos }) => grupos)));
console.log(`Mantidos ${mantidos}; novos nos índices ${saida.map((x, i) => (x.novo ? i : -1)).filter((i) => i >= 0).join(', ') || 'nenhum'}.`);
const nunca = cats.filter((c) => !usoCat.has(c)).map((c) => c.nome);
console.log(`${saida.length} quebra-cabeças; ${tentativas} tentativas para os novos.`);
if (nunca.length) console.log('Categorias que não entraram:', nunca.join('; '));
