// Contornos dos países em alta resolução para o "País pelo Contorno" (pedido de 03/12/2026: as formas
// de 1:50m ficavam serrilhadas). Fonte: Natural Earth 1:10m (domínio público).
// Cada país vira um caminho SVG já projetado (longitude encolhida pelo cosseno da latitude do centro,
// para a forma não sair esticada perto dos polos), com a caixa que o envolve.
// Uso: node tools/dados/contornos.mjs [arquivo .geojson já baixado]
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const URL_NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson';
const ne = process.argv[2]
  ? JSON.parse(await readFile(process.argv[2], 'utf8'))
  : await (await fetch(URL_NE, { headers: { 'User-Agent': 'minijogos-dados/0.1 (projeto de codigo aberto)' } })).json();
const paises = JSON.parse(await readFile(join(raiz, 'data', 'paises', 'paises.json'), 'utf8'));
const ids = new Set(paises.map((p) => p.id));

function simplificar(pontos, tol) {
  if (pontos.length < 4) return pontos;
  const manter = new Uint8Array(pontos.length);
  manter[0] = manter[pontos.length - 1] = 1;
  const pilha = [[0, pontos.length - 1]];
  while (pilha.length) {
    const [ini, fim] = pilha.pop();
    const [x1, y1] = pontos[ini], [x2, y2] = pontos[fim];
    const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
    let max = 0, idx = -1;
    for (let i = ini + 1; i < fim; i++) {
      const [x, y] = pontos[i];
      const t = l ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l)) : 0;
      const d = Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol) { manter[idx] = 1; pilha.push([ini, idx], [idx, fim]); }
  }
  return pontos.filter((_, i) => manter[i]);
}
const area = (a) => Math.abs(a.reduce((s, [x, y], i) => { const [x2, y2] = a[(i + 1) % a.length]; return s + x * y2 - x2 * y; }, 0) / 2);

const porId = new Map();
for (const f of ne.features) {
  const p = f.properties;
  const id = [p.ISO_A3, p.ADM0_A3, p.ISO_A3_EH].find((x) => x && x !== '-99' && ids.has(x)) ?? (p.ADM0_A3 === 'KOS' ? 'UNK' : null);
  if (!id || !ids.has(id)) continue;
  const g = f.geometry;
  const polis = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  porId.set(id, [...(porId.get(id) ?? []), ...polis.map((poli) => poli[0])]);
}

const saida = {};
let pontosTotal = 0;
for (const [id, aneisBrutos] of porId) {
  // Países que cruzam a linha de data (Rússia, Fiji, Kiribati): leva as longitudes negativas para além de 180.
  const cruza = aneisBrutos.some((a) => a.some(([lo]) => lo > 170)) && aneisBrutos.some((a) => a.some(([lo]) => lo < -170));
  let aneis = aneisBrutos.map((a) => a.map(([lo, la]) => [cruza && lo < 0 ? lo + 360 : lo, la]));
  const maior = Math.max(...aneis.map(area));
  // Fica a parte principal e as ilhas que contam na forma (pelo menos 0,4% da maior, ou grandes por si).
  aneis = aneis.filter((a) => area(a) >= maior * 0.004 || area(a) > 0.5);
  const todos = aneis.flat();
  const laMed = (Math.min(...todos.map((q) => q[1])) + Math.max(...todos.map((q) => q[1]))) / 2;
  const k = Math.cos((laMed * Math.PI) / 180);
  const proj = aneis.map((a) => a.map(([lo, la]) => [lo * k, -la]));
  const xs = proj.flat().map((q) => q[0]), ys = proj.flat().map((q) => q[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  const lado = Math.max(w, h);
  // Tolerância: 1/900 do lado maior (o desenho tem uns 300 px; sobra detalhe para telas densas).
  const tol = lado / 900;
  const dec = lado > 20 ? 2 : lado > 2 ? 3 : 4;
  const r = (v) => Number(v.toFixed(dec));
  const d = proj.map((a) => simplificar(a, tol)).filter((a) => a.length >= 4 && area(a) > (lado / 300) ** 2).map((a) => {
    pontosTotal += a.length;
    return 'M' + a.map(([x, y]) => `${r(x - x0)} ${r(y - y0)}`).join('L') + 'Z';
  }).join('');
  saida[id] = { d, caixa: [r(w), r(h)] };
}
await writeFile(join(raiz, 'data', 'paises', 'contornos.json'), JSON.stringify(saida));
console.log(`${Object.keys(saida).length} contornos, ${pontosTotal} pontos; sem contorno: ${paises.filter((p) => !saida[p.id]).map((p) => p.id).join(', ') || 'nenhum'}`);
