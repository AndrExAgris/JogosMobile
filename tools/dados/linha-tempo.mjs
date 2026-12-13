// Monta data/linha-tempo/eventos.json a partir de tools/dados/linha-tempo/eventos.txt, conferindo cada ano
// no Wikidata pelo artigo da Wikipédia em português (P585 data, P580 início, P571 fundação/criação, P577
// publicação, P1619 inauguração, P569/P570 nascimento/morte). Cache em tools/dados/.cache/linha-tempo.json.
// Uso: node tools/dados/linha-tempo.mjs [--offline]
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
const RAIZ = new URL('../../', import.meta.url);
const CACHE = new URL('tools/dados/.cache/linha-tempo.json', RAIZ);
const offline = process.argv.includes('--offline');
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};
const UA = { 'User-Agent': 'MinijogosDados/1.0 (dados abertos)' };
const linhas = readFileSync(new URL('tools/dados/linha-tempo/eventos.txt', RAIZ), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#'));
// Datas aceitas: momento, início, fim, fundação, publicação, inauguração, descoberta, lançamento, primeiro voo,
// estreia, dissolução, entrada em serviço.
const PROPS = ['P585', 'P580', 'P582', 'P571', 'P577', 'P1619', 'P575', 'P619', 'P606', 'P1191', 'P576', 'P729'];
const ano = (v) => { const m = /^([+-])(\d+)-/.exec(v?.time ?? ''); return m ? (m[1] === '-' ? -Number(m[2]) : Number(m[2])) : null; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
async function json(u) {
  for (let t = 0; ; t++) {
    const r = await fetch(u, { headers: UA });
    const x = await r.text();
    try { return JSON.parse(x); } catch { if (t > 5) throw new Error(x.slice(0, 200)); await espera(5000 * (t + 1)); }
  }
}
/** Busca em lotes de 50 (artigo → item, item → datas), para não estourar o limite de pedidos. */
async function carregar(titulos) {
  const faltam = [...new Set(titulos)].filter((t) => !cache[t]);
  if (offline || !faltam.length) return;
  for (let i = 0; i < faltam.length; i += 50) {
    const lote = faltam.slice(i, i + 50);
    const j = await json(`https://pt.wikipedia.org/w/api.php?action=query&prop=pageprops&ppprop=wikibase_item&redirects=1&format=json&titles=${encodeURIComponent(lote.join('|'))}`);
    const norm = Object.fromEntries([...(j.query.normalized ?? []), ...(j.query.redirects ?? [])].map((x) => [x.from, x.to]));
    const porTitulo = Object.fromEntries(Object.values(j.query.pages).map((p) => [p.title, p.pageprops?.wikibase_item ?? null]));
    const item = (t) => { let x = t; for (let k = 0; k < 3 && norm[x]; k++) x = norm[x]; return porTitulo[x] ?? null; };
    const qs = lote.map(item).filter(Boolean);
    const ents = qs.length ? (await json(`https://www.wikidata.org/w/api.php?action=wbgetentities&props=claims&format=json&ids=${qs.join('|')}`)).entities : {};
    for (const t of lote) {
      const q = item(t);
      const e = q && ents[q];
      const anos = {};
      if (e) for (const pr of [...PROPS, 'P569', 'P570']) {
        const v = (e.claims?.[pr] ?? []).map((c) => ano(c.mainsnak.datavalue?.value)).filter((x) => x !== null);
        if (v.length) anos[pr] = v;
      }
      cache[t] = { q, anos };
    }
    await espera(1500);
  }
}
const buscar = async (t) => cache[t] ?? null;
await carregar(linhas.flatMap((l) => l.split('|')[2].trim().split('=')[0].split(';').map((t) => t.trim())));
const saida = [], problemas = [], manuais = [];
for (const l of linhas) {
  const [a, texto, ref] = l.split('|').map((s) => s.trim());
  const [titulos, tipo] = ref.split('=');
  // Vários artigos possíveis separados por ";": vale o primeiro que existir. "!" no fim: conferido à mão.
  const manual = ref.endsWith('!');
  const cands = titulos.replace(/!$/, '').split(';').map((t) => t.trim());
  const titulo = cands.find((t) => cache[t]?.q) ?? cands[0];
  const r = await buscar(titulo);
  const esperado = Number(a);
  let ok = false, achados = [];
  if (r?.q) {
    const props = tipo === 'morte' ? ['P570'] : tipo === 'nascimento' ? ['P569'] : PROPS;
    achados = props.flatMap((p) => r.anos[p] ?? []);
    ok = achados.includes(esperado);
  }
  if (!ok && manual) { manuais.push(`${esperado} ${texto}`); ok = true; }
  if (!ok) problemas.push(`${esperado} ${texto} (${titulo}${r?.q ? ` ${r.q}: ${achados.join(', ') || 'sem data'}` : ': sem item'})`);
  saida.push({ ano: esperado, texto, q: r?.q ?? null, conferido: ok });
}
mkdirSync(new URL('data/linha-tempo/', RAIZ), { recursive: true });
writeFileSync(CACHE, JSON.stringify(cache));
writeFileSync(new URL('data/linha-tempo/eventos.json', RAIZ), JSON.stringify(saida.filter((x) => x.conferido).map(({ ano, texto, q }) => ({ ano, texto, q }))));
console.log(`${saida.length} acontecimentos, ${saida.length - problemas.length - manuais.length} conferidos no Wikidata, ${manuais.length} à mão.`);
if (problemas.length) console.log('Sem confirmação automática (conferir à mão):\n  ' + problemas.join('\n  '));
