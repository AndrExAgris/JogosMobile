// Monta data/conexoes/quebra-cabecas.json a partir de tools/dados/conexoes/categorias.txt.
// Cada quebra-cabeça: 4 categorias de níveis diferentes quando possível, 4 palavras de cada. Só entra se:
//  - houver exatamente UMA forma de dividir as 16 palavras em 4 grupos de 4 que caibam numa categoria do
//    banco (todas as categorias, não só as 4 escolhidas; as de regra são aplicadas a todas as palavras;
//    as palavras com "?" contam como da categoria);
//  - houver pelo menos 2 armadilhas: palavra que também cabe em outra das categorias do quebra-cabeça,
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
  saida[i] = { grupos: q, armadilhas: 0 };
  vistos.add(chaveDe(q.map((g) => g.palavras)));
  cs.forEach((c) => usoCat.set(c, (usoCat.get(c) ?? 0) + 1));
  mantidos++;
});
let tentativas = 0;
while (saida.some((x) => !x) && tentativas < 400000) {
  tentativas++;
  // Um de cada nível, com às vezes dois do 1 ou do 2 no lugar do 4 (para variar); as menos usadas primeiro.
  const niveis = rnd() < 0.75 ? [1, 2, 3, 4] : rnd() < 0.5 ? [1, 2, 2, 3] : [1, 1, 2, 3];
  const escolhidas = [];
  for (const n of niveis) {
    const op = porNivel[n - 1].filter((c) => !escolhidas.includes(c)).sort((a, b) => (usoCat.get(a) ?? 0) - (usoCat.get(b) ?? 0) + (rnd() - 0.5) * 6);
    escolhidas.push(op[0]);
  }
  // Palavras: de preferência as que também cabem em outra escolhida (armadilha), mas só uma por grupo.
  const grupos = [];
  const usadas = new Set();
  let ok = true;
  for (const c of escolhidas) {
    const livres = c.palavras.filter((w) => !usadas.has(norm(w)));
    const armadilhas = livres.filter((w) => escolhidas.some((o) => o !== c && pertence(o, norm(w))));
    const limpas = livres.filter((w) => !armadilhas.includes(w));
    const nArm = armadilhas.length && rnd() < 0.7 ? 1 : 0;
    const g = [...sortear(armadilhas, nArm), ...sortear(limpas, 4 - nArm)];
    if (g.length < 4) { ok = false; break; }
    g.forEach((w) => usadas.add(norm(w)));
    grupos.push(g);
  }
  if (!ok) continue;
  const ws = grupos.flat().map(norm);
  if (new Set(ws).size !== 16) continue;
  // Armadilhas: palavras que cabem em outra escolhida + categorias de fora com 4 ou mais palavras.
  let arm = 0;
  grupos.forEach((g, k) => g.forEach((w) => { if (escolhidas.some((o, j) => j !== k && pertence(o, norm(w)))) arm++; }));
  for (const c of cats) if (!escolhidas.includes(c) && ws.filter((w) => pertence(c, w)).length >= 4) arm++;
  if (arm < 2) continue;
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
