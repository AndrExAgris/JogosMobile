// Consulta o Wikidata (CC0) para montar os bancos de conhecimento:
//  - data/conhecimento/filmes.json: filmes famosos com ano, gênero, país, direção, elenco e prêmios
//  - tools/dados/gerado/wikidata.json: perguntas de modelo, que montar.mjs junta no banco SQLite
// Uso: node tools/dados/wikidata.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { anotar } from './dificuldade.mjs';
import { montar as montarBanco } from './montar.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const saida = join(raiz, 'data', 'conhecimento');
const AGENTE = { 'User-Agent': 'minijogos-dados/0.1 (projeto de codigo aberto)', Accept: 'application/sparql-results+json' };

async function sparql(consulta, tentativas = 3) {
  for (let t = 1; ; t++) {
    const r = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST', headers: { ...AGENTE, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `query=${encodeURIComponent(consulta)}`,
      signal: AbortSignal.timeout(90000),
    }).catch((e) => ({ ok: false, status: e.name, text: async () => String(e) }));
    if (r.ok) {
      // Às vezes o servidor corta a resposta no meio (tempo esgotado): aí tenta de novo.
      const json = await r.json().catch(() => null);
      if (json) return json.results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
      if (t >= tentativas) throw new Error('SPARQL: resposta cortada');
      await new Promise((ok) => setTimeout(ok, 15000 * t));
      continue;
    }
    if (t >= tentativas) throw new Error(`SPARQL ${r.status}: ${(await r.text()).slice(0, 300)}`);
    await new Promise((ok) => setTimeout(ok, 5000 * t));
  }
}
/** Consulta que pode falhar: devolve lista vazia e avisa, sem derrubar o resto. */
async function talvez(nome, consulta) {
  const t0 = Date.now();
  const { existsSync, readFileSync, writeFileSync, mkdirSync } = await import('node:fs');
  const pasta = join(raiz, 'tools', 'dados', '.cache');
  const arq = join(pasta, `wd-${nome}.json`);
  if (existsSync(arq)) return JSON.parse(readFileSync(arq, 'utf8'));
  try {
    const r = await sparql(consulta, 2);
    mkdirSync(pasta, { recursive: true });
    writeFileSync(arq, JSON.stringify(r));
    console.log(`  ${nome}: ${r.length} linhas em ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    return r;
  } catch (e) {
    console.log(`  ${nome}: falhou (${e.message.slice(0, 80)})`);
    return [];
  }
}
const id = (uri) => uri.replace('http://www.wikidata.org/entity/', '');
const ROTULO = 'SERVICE wikibase:label { bd:serviceParam wikibase:language "pt-br,pt". }';
/** Para nomes de pessoas: o rótulo em inglês serve de reserva (James Cameron não tem rótulo em português). */
/**
 * Nomes de pessoas pelos rótulos (pt-br, pt, mul, en), consultados direto: o serviço de rótulos do
 * SPARQL às vezes devolve só o código (Christopher Nolan, James Cameron) e a API limita os pedidos.
 */
/**
 * Ordem dos créditos: o elenco (P161) e as vozes (P725) na ordem em que aparecem na página do filme,
 * que costuma seguir os créditos (o SPARQL não guarda a ordem). Guardado em .cache/wd-creditos.json.
 */
async function creditos(ids) {
  const { existsSync, readFileSync, writeFileSync } = await import('node:fs');
  const arq = join(raiz, 'tools', 'dados', '.cache', 'wd-creditos.json');
  const cache = existsSync(arq) ? JSON.parse(readFileSync(arq, 'utf8')) : {};
  const faltam = ids.filter((q) => !cache[q]);
  const um = async (q) => {
    for (let t = 1; t <= 6; t++) {
      const r = await fetch(`https://www.wikidata.org/wiki/Special:EntityData/${q}.json`, { headers: { 'User-Agent': 'minijogos-dados/0.1 (projeto de codigo aberto)' } }).catch(() => null);
      if (r?.ok) {
        const c = (await r.json()).entities?.[q]?.claims ?? {};
        const lista = (p) => (c[p] ?? []).filter((x) => x.rank !== 'deprecated').map((x) => x.mainsnak?.datavalue?.value?.id).filter(Boolean);
        cache[q] = { elenco: lista('P161'), vozes: lista('P725') };
        return;
      }
      await new Promise((ok) => setTimeout(ok, 3000 * t));
    }
    cache[q] = { elenco: [], vozes: [] };
  };
  for (let i = 0; i < faltam.length; i += 4) {
    await Promise.all(faltam.slice(i, i + 4).map(um));
    if (i % 100 === 0) { writeFileSync(arq, JSON.stringify(cache)); process.stdout.write('c'); }
  }
  writeFileSync(arq, JSON.stringify(cache));
  return cache;
}
const nomes = new Map();
async function nomear(qs) {
  const faltam = [...new Set(qs)].filter((q) => !nomes.has(q));
  const ordem = ['pt-br', 'pt', 'mul', 'en'];
  for (let i = 0; i < faltam.length; i += 300) {
    const valores = faltam.slice(i, i + 300).map((q) => `wd:${q}`).join(' ');
    const linhas = await sparql(`SELECT ?a ?n (LANG(?n) AS ?l) WHERE { VALUES ?a { ${valores} } ?a rdfs:label ?n FILTER(LANG(?n) IN ("pt-br", "pt", "mul", "en")) }`, 4);
    const melhor = new Map();
    for (const x of linhas) {
      const q = id(x.a), k = ordem.indexOf(x.l);
      if (!melhor.has(q) || k < melhor.get(q)[0]) melhor.set(q, [k, x.n]);
    }
    for (const q of faltam.slice(i, i + 300)) nomes.set(q, melhor.get(q)?.[1] ?? '');
    process.stdout.write('n');
  }
}
/** Rótulo em português do Brasil, com o de Portugal como reserva; descarta rótulo que é só o código Q. */
const bom = (s) => s && !/^Q\d+$/.test(s) && !/^\d+$/.test(s);
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Nomes de país padronizados (rótulos oficiais ou históricos do Wikidata viram o nome comum). */
const NOME_PAIS = { Inglaterra: 'Reino Unido', Escócia: 'Reino Unido', 'País de Gales': 'Reino Unido', 'República da Irlanda': 'Irlanda', 'República Popular da China': 'China', 'Alemanha Ocidental': 'Alemanha', 'Alemanha Oriental': 'Alemanha', 'Reino dos Países Baixos': 'Países Baixos', 'Reino da Dinamarca': 'Dinamarca', 'Reino da Noruega': 'Noruega', 'Reino da Suécia': 'Suécia', 'Reino da Espanha': 'Espanha' };
const normPais = (p) => NOME_PAIS[p] ?? p;
/** Erros de digitação conhecidos nos rótulos em português. */
const corrigir = (t) => t.replace('Dolár', 'Dólar').replace(/^Croato$/, 'Croata');
const CONTINENTES = new Set(['África', 'América do Norte', 'América do Sul', 'Ásia', 'Europa', 'Oceania']);

async function filmes() {
  console.log('Filmes famosos…');
  const { existsSync: existe, readFileSync: ler, writeFileSync: gravar, mkdirSync } = await import('node:fs');
  const emCache = async (nome, consulta) => {
    const arq = join(raiz, 'tools', 'dados', '.cache', `wd-${nome}.json`);
    if (existe(arq)) return JSON.parse(ler(arq, 'utf8'));
    const r = await sparql(consulta, 6);
    mkdirSync(dirname(arq), { recursive: true });
    gravar(arq, JSON.stringify(r));
    return r;
  };
  // Famosos pelo número de artigos na Wikipédia (clássicos entram por aqui).
  const lista = await emCache('filmes-lista', `SELECT ?f ?links WHERE { ?f wdt:P31 wd:Q11424 ; wikibase:sitelinks ?links . FILTER(?links >= 45) }`);
  // Maiores bilheterias em dólar (pedido de 03/12/2026), com animações, que no Wikidata
  // costumam ser "filme de animação" (Q202866) e não "filme" (Q11424).
  const bilheterias = await emCache('filmes-bilheteria', `SELECT ?f (MAX(?v) AS ?bil) WHERE {
    VALUES ?tipo { wd:Q11424 wd:Q202866 wd:Q24869 wd:Q29168811 }
    ?f wdt:P31 ?tipo ; p:P2142 ?st . ?st psv:P2142 [ wikibase:quantityAmount ?v ; wikibase:quantityUnit wd:Q4917 ] .
    FILTER(?v > 150000000) } GROUP BY ?f ORDER BY DESC(?bil) LIMIT 700`);
  const bilheteria = new Map(bilheterias.map((l) => [id(l.f), Math.round(Number(l.bil))]));
  const porId = new Map();
  for (const l of lista) porId.set(id(l.f), { id: id(l.f), titulo: '', links: Number(l.links) });
  for (const k of bilheteria.keys()) if (!porId.has(k)) porId.set(k, { id: k, titulo: '', links: 0 });
  // Títulos: rótulo pt-br; se for igual ao inglês, o título do artigo da Wikipédia em português
  // (que costuma usar o título brasileiro); depois o rótulo pt. Também marca as animações.
  const todosIds = [...porId.keys()];
  const animacoes = new Set();
  for (let i = 0; i < todosIds.length; i += 80) {
    const valores = todosIds.slice(i, i + 80).map((k) => `wd:${k}`).join(' ');
    const rot = await sparql(`SELECT ?f ?br ?pt ?en ?wp ?links ?anim WHERE { VALUES ?f { ${valores} }
      OPTIONAL { ?f rdfs:label ?br FILTER(LANG(?br) = "pt-br") } OPTIONAL { ?f rdfs:label ?pt FILTER(LANG(?pt) = "pt") }
      OPTIONAL { ?f rdfs:label ?en FILTER(LANG(?en) = "en") } OPTIONAL { ?f wikibase:sitelinks ?links }
      OPTIONAL { ?art schema:about ?f ; schema:isPartOf <https://pt.wikipedia.org/> ; schema:name ?wp }
      OPTIONAL { ?f wdt:P31 wd:Q202866 . BIND(1 AS ?anim) } }`, 4);
    for (const l of rot) {
      const f = porId.get(id(l.f));
      const wp = (l.wp ?? '').replace(/\s*\((filme|filme de animação|desenho animado)[^)]*\)$/i, '');
      const ingles = (t) => t && l.en && t === l.en;
      const pt = [l.br, wp, l.pt].find((t) => t && !ingles(t));
      f.titulo = pt ?? l.br ?? wp ?? l.pt ?? '';
      f.ingles = !pt;
      if (l.links) f.links = Math.max(f.links, Number(l.links));
      if (l.anim) animacoes.add(f.id);
    }
    process.stdout.write('·');
  }
  // Títulos brasileiros escritos à mão (tools/dados/filmes/titulos.txt); título em inglês sem tradução sai.
  const titulos = new Map(ler(join(raiz, 'tools', 'dados', 'filmes', 'titulos.txt'), 'utf8').split('\n')
    .filter((x) => x.includes('|') && !x.startsWith('#')).map((x) => x.split('|').map((y) => y.trim())));
  const descartados = [];
  for (const [k, f] of porId) {
    const t = titulos.get(f.titulo);
    if (t) { if (t !== '=') f.titulo = t; f.ingles = false; }
    if (!f.titulo || f.ingles) { if (bilheteria.has(k) || f.links >= 70) descartados.push(`${f.titulo}|`); porId.delete(k); }
  }
  if (descartados.length) gravar(join(raiz, 'tools', 'dados', '.cache', 'filmes-sem-titulo.txt'), descartados.join('\n'));
  const ids = [...porId.keys()];
  console.log(ids.length, 'filmes; buscando detalhes…');
  const det = new Map(ids.map((k) => [k, { ano: 0, generos: new Set(), paises: new Set(), direcao: new Set(), elenco: new Map(), premios: new Set() }]));
  for (let i = 0; i < ids.length; i += 60) {
    const valores = ids.slice(i, i + 60).map((k) => `wd:${k}`).join(' ');
    // Uma consulta por propriedade: juntas, o produto das listas estourava e o servidor cortava linhas
    // (Avatar e Titanic ficavam sem direção e sem os protagonistas).
    for (const [prop, campo] of [['P577', 'data'], ['P136', 'g'], ['P495', 'p'], ['P57', 'd']]) {
      const rotulo = campo === 'data' || campo === 'd' ? '' : `?${campo}Label`;
      const linhas = await sparql(`SELECT ?f ?${campo} ${rotulo} WHERE { VALUES ?f { ${valores} } ?f wdt:${prop} ?${campo} . ${prop === 'P57' ? '' : ROTULO} }`);
      for (const l of linhas) {
        const d = det.get(id(l.f));
        if (l.data) { const a = Number(l.data.slice(0, 4)); if (a && (!d.ano || a < d.ano)) d.ano = a; }
        if (bom(l.gLabel)) d.generos.add(l.gLabel);
        if (bom(l.pLabel)) d.paises.add(l.pLabel);
        if (l.d) d.direcao.add(id(l.d));
      }
    }
    // Só quem atua: o P161 às vezes traz o autor do livro ou o diretor (2001 listava Arthur C. Clarke,
    // Gangues de Nova York listava Martin Scorsese). Consultas simples por identificador, filtro aqui.
    const elenco = [...await sparql(`SELECT ?f ?a ?al WHERE { VALUES ?f { ${valores} } ?f wdt:P161 ?a . ?a wikibase:sitelinks ?al . FILTER(?al >= 25) }`),
      ...(await sparql(`SELECT ?f ?a ?al WHERE { VALUES ?f { ${valores} } ?f wdt:P725 ?a . ?a wikibase:sitelinks ?al . FILTER(?al >= 25) }`)).map((l) => ({ ...l, voz: 1 }))];
    const pessoas = [...new Set(elenco.map((l) => id(l.a)))];
    const atua = new Set();
    for (let k = 0; k < pessoas.length; k += 150) {
      const vp = pessoas.slice(k, k + 150).map((q) => `wd:${q}`).join(' ');
      const oc = await sparql(`SELECT DISTINCT ?a WHERE { VALUES ?a { ${vp} } ?a wdt:P106 ?oc . VALUES ?oc { wd:Q33999 wd:Q10800557 wd:Q10798782 wd:Q2405480 wd:Q2259451 wd:Q948329 wd:Q4610556 wd:Q245068 } }`);
      for (const l of oc) atua.add(id(l.a));
    }
    const fora = await sparql(`SELECT ?f ?p WHERE { VALUES ?f { ${valores} } { ?f wdt:P57 ?p } UNION { ?f wdt:P58 ?p } UNION { ?f wdt:P144 ?o . ?o wdt:P50 ?p } }`);
    const naoAtua = new Set(fora.map((l) => `${id(l.f)} ${id(l.p)}`));
    for (const l of elenco) {
      if ((!l.voz && !atua.has(id(l.a))) || naoAtua.has(`${id(l.f)} ${id(l.a)}`)) continue;
      // A posição nos créditos vem depois (creditos()); aqui fica a fama, para desempate.
      det.get(id(l.f)).elenco.set(id(l.a), 1000 - Number(l.al));
    }
    const premios = await sparql(`SELECT ?f ?prLabel WHERE { VALUES ?f { ${valores} } ?f wdt:P166 ?pr . ${ROTULO} }`);
    for (const l of premios) if (bom(l.prLabel) && /oscar|óscar|globo de ouro|palma de ouro|leão de ouro|urso de ouro|bafta/i.test(l.prLabel)) det.get(id(l.f)).premios.add(l.prLabel);
    process.stdout.write('.');
  }
  console.log();
  // Ordem dos créditos: quem aparece antes na página do filme vem antes; quem não aparece fica no fim, pela fama.
  const ordem = await creditos(ids);
  for (const [k, d] of det) {
    const lista = [...(ordem[k]?.elenco ?? []), ...(ordem[k]?.vozes ?? [])];
    for (const [q, fama] of d.elenco) { const p = lista.indexOf(q); d.elenco.set(q, p >= 0 ? p : 1000 + fama); }
  }
  console.log();
  // Códigos de pessoas viram nomes.
  await nomear([...det.values()].flatMap((d) => [...d.direcao, ...d.elenco.keys()]));
  for (const d of det.values()) {
    d.direcao = new Set([...d.direcao].map((q) => nomes.get(q)).filter(bom));
    d.elenco = new Map([...d.elenco].map(([q, n]) => [nomes.get(q), n]).filter(([nome]) => bom(nome)));
  }
  return ids.map((k) => {
    const f = porId.get(k), d = det.get(k);
    return {
      titulo: f.titulo, ano: d.ano, generos: [...d.generos].slice(0, 3), paises: [...d.paises].slice(0, 2),
      direcao: [...d.direcao].slice(0, 2), elenco: [...d.elenco.entries()].sort((a, b) => a[1] - b[1]).slice(0, 3).map(([n]) => n),
      premios: [...d.premios].slice(0, 3), fama: f.links,
      ...(bilheteria.has(k) ? { bilheteria: bilheteria.get(k) } : {}),
      ...(animacoes.has(k) || [...d.generos].some((g) => /anima/i.test(g) && !/live/i.test(g)) ? { animacao: true } : {}),
    };
  })
    // Animação pode vir sem elenco (vozes nem sempre estão no Wikidata). Bilheterias de antes de 1970 ficam de fora.
    .filter((f) => f.ano && f.direcao.length && (f.elenco.length || f.animacao) && f.generos.length && (f.ano >= 1970 || !f.bilheteria || f.fama >= 45))
    .sort((a, b) => (b.bilheteria ?? 0) - (a.bilheteria ?? 0) || b.fama - a.fama);
}

/** Monta perguntas de múltipla escolha: resposta certa + 3 erradas do mesmo tipo. */
function montar(categoria, linhas, texto, campoResposta, campoChave = null, tipo = 'outro') {
  const respostas = [...new Set(linhas.map((l) => l[campoResposta]))];
  const vistas = new Set();
  const perguntas = [];
  for (const l of linhas) {
    const chave = campoChave ? l[campoChave] : JSON.stringify(l);
    if (vistas.has(chave)) continue;
    vistas.add(chave);
    // Só perguntas com uma resposta (sem ambiguidade).
    const certas = new Set(linhas.filter((x) => (campoChave ? x[campoChave] === chave : x === l)).map((x) => x[campoResposta]));
    if (certas.size !== 1) continue;
    const erradas = respostas.filter((r) => !certas.has(r));
    if (erradas.length < 3) continue;
    perguntas.push({ c: categoria, p: texto(l), r: l[campoResposta], pool: erradas, t: tipo });
  }
  return perguntas;
}
function sortearErradas(perguntas) {
  let s = 12345;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  return perguntas.map(({ pool, ...q }) => {
    const e = new Set();
    while (e.size < 3) e.add(pool[Math.floor(rnd() * pool.length)]);
    return { ...q, e: [...e] };
  });
}

async function perguntas(listaFilmes) {
  const P = [];
  console.log('Perguntas: países…');
  const paises = (await talvez('paises', `SELECT ?pLabel ?capLabel ?moedaLabel ?contLabel ?links WHERE { ?p wdt:P31 wd:Q3624078 ; wikibase:sitelinks ?links . FILTER(?links >= 150)
    OPTIONAL { ?p wdt:P36 ?cap } OPTIONAL { ?p wdt:P38 ?moeda } OPTIONAL { ?p wdt:P30 ?cont } ${ROTULO} }`)).filter((l) => bom(l.pLabel));
  // Sem capitais disputadas ou antigas entre as opções.
  const CAPITAL_RUIM = new Set(['Jerusalém Oriental', 'Jerusalém', 'São Petersburgo']);
  P.push(...montar('Mundo', paises.filter((l) => bom(l.capLabel)), (l) => `Qual é a capital deste país: ${l.pLabel}?`, 'capLabel', 'pLabel', 'capital-pais').map((q) => ({ ...q, pool: q.pool.filter((c) => !CAPITAL_RUIM.has(c)) })));
  P.push(...montar('Mundo', paises.filter((l) => CONTINENTES.has(l.contLabel)), (l) => `Em que continente fica este país: ${l.pLabel}?`, 'contLabel', 'pLabel', 'continente'));
  P.push(...montar('Sociedade', paises.filter((l) => bom(l.moedaLabel)).map((l) => ({ ...l, moeda: corrigir(maiuscula(l.moedaLabel)) })), (l) => `Qual é a moeda deste país: ${l.pLabel}?`, 'moeda', 'pLabel', 'moeda'));

  console.log('Perguntas: obras e pessoas…');
  const pinturas = (await talvez('pinturas', `SELECT ?oLabel ?aLabel WHERE { ?o wdt:P31 wd:Q3305213 ; wdt:P170 ?a ; wikibase:sitelinks ?l . FILTER(?l >= 35) ${ROTULO} }`)).filter((l) => bom(l.oLabel) && bom(l.aLabel));
  P.push(...montar('Artes e Entretenimento', pinturas, (l) => `Quem pintou "${l.oLabel}"?`, 'aLabel', 'oLabel', 'pintura'));
  // Sem os livros da Bíblia (autoria tradicional, não é pergunta de "quem escreveu").
  const BIBLICOS = new Set(['Paulo de Tarso', 'Marcos', 'Moisés', 'Lucas', 'João de Patmos', 'Salomão', 'Mateus', 'João Evangelista', 'Davi', 'Natã', 'Vyasa', 'Valmiki']);
  // Os dois irmãos Grimm aparecem separados ou juntos: um nome só.
  const autor = (a) => (/^(Jacob|Wilhelm) Grimm$/.test(a) ? 'Irmãos Grimm' : a);
  const livros = (await talvez('livros', `SELECT ?oLabel ?aLabel WHERE { ?o wdt:P31 wd:Q7725634 ; wdt:P50 ?a ; wikibase:sitelinks ?l . FILTER(?l >= 50) ${ROTULO} }`)).filter((l) => bom(l.oLabel) && bom(l.aLabel) && !BIBLICOS.has(l.aLabel) && !/vários|desconhecid|anônim/i.test(l.aLabel)).map((l) => ({ ...l, aLabel: autor(l.aLabel) }))
    // Título sem rótulo em português (veio o original em inglês ou alemão): os conhecidos com o título brasileiro, o resto fora.
    .map((l) => ({ ...l, oLabel: { 'A Christmas Carol': 'Um Conto de Natal', 'Hänsel und Gretel': 'João e Maria', 'The Time Machine': 'A Máquina do Tempo' }[l.oLabel] ?? l.oLabel }))
    .filter((l) => !/^The |\b(of|the|and|und|der|die|das)\b/.test(l.oLabel));
  // Só autores com dois livros ou mais no banco (conhecidos), na resposta e nas opções; sem obras de autoria dupla famosa.
  const vezesAutor = new Map();
  for (const l of livros) vezesAutor.set(l.aLabel, (vezesAutor.get(l.aLabel) ?? 0) + 1);
  P.push(...montar('Artes e Entretenimento', livros.filter((l) => !['Manifesto Comunista'].includes(l.oLabel) && vezesAutor.get(l.aLabel) >= 2), (l) => `Quem escreveu "${l.oLabel}"?`, 'aLabel', 'oLabel', 'livro')
    .map((q) => ({ ...q, pool: q.pool.filter((a) => vezesAutor.get(a) >= 2 && !/vários|desconhecid|anônim/i.test(a)) })).filter((q) => q.pool.length >= 3));
  const filmesDir = listaFilmes.slice(0, 250).map((f) => ({ t: f.titulo, d: f.direcao[0], n: f.direcao.length, a: String(f.ano) }));
  // Diretor: só os diretores famosos de verdade (regra de ouro: qualquer pessoa no Brasil sabe), na resposta e nas
  // opções, e só filmes de um diretor só. Os de franquia (Bill Condon, Marc Webb...) ficariam impossíveis.
  const DIRETORES = new Set([
    'Steven Spielberg', 'James Cameron', 'Christopher Nolan', 'George Lucas', 'Peter Jackson', 'Tim Burton', 'Quentin Tarantino',
    'Martin Scorsese', 'Ridley Scott', 'Francis Ford Coppola', 'Stanley Kubrick', 'Alfred Hitchcock', 'Clint Eastwood',
    'Robert Zemeckis', 'Michael Bay', 'Guillermo del Toro', 'Alfonso Cuarón', 'Carlos Saldanha', 'Fernando Meirelles',
    'Sam Raimi', 'Woody Allen', 'Denis Villeneuve', 'Wes Anderson', 'Mel Gibson', 'Ron Howard', 'Chris Columbus',
    'J. J. Abrams', 'Zack Snyder', 'Jon Favreau', 'James Gunn', 'Taika Waititi', 'Guy Ritchie', 'Hayao Miyazaki',
    'Roland Emmerich', 'David Fincher', 'Danny Boyle', 'Ang Lee', 'Greta Gerwig', 'Sofia Coppola', 'Spike Lee', 'Walter Salles',
  ]);
  P.push(...montar('Artes e Entretenimento', filmesDir.filter((f) => f.n === 1 && DIRETORES.has(f.d)), (l) => `Quem dirigiu o filme "${l.t}"?`, 'd', 't', 'diretor'));
  P.push(...montar('Artes e Entretenimento', filmesDir.slice(0, 80), (l) => `Em que ano foi lançado o filme "${l.t}"?`, 'a', 't', 'ano-filme'));

  console.log('Perguntas: ciência…');
  const elementos = (await talvez('elementos', `SELECT ?eLabel ?simbolo ?numero WHERE { ?e wdt:P31 wd:Q11344 ; wdt:P246 ?simbolo ; wdt:P1086 ?numero . FILTER(?numero <= 92) ${ROTULO} }`)).filter((l) => bom(l.eLabel));
  P.push(...montar('Ciência e Tecnologia', elementos, (l) => `Qual é o símbolo químico do elemento ${l.eLabel.toLowerCase()}?`, 'simbolo', 'eLabel', 'simbolo'));
  P.push(...montar('Ciência e Tecnologia', elementos.map((l) => ({ ...l, n2: maiuscula(l.eLabel) })), (l) => `Qual elemento químico tem o símbolo ${l.simbolo}?`, 'n2', 'simbolo', 'elemento'));
  const cientistas = (await talvez('cientistas', `SELECT ?pLabel ?campoLabel WHERE { ?p wdt:P106 wd:Q901 ; wdt:P101 ?campo ; wikibase:sitelinks ?l . FILTER(?l >= 120) ${ROTULO} }`)).filter((l) => bom(l.pLabel) && bom(l.campoLabel));
  P.push(...montar('Ciência e Tecnologia', cientistas, (l) => `Em que área ${l.pLabel} ficou conhecido(a)?`, 'campoLabel', 'pLabel', 'cientista'));
  console.log('Perguntas: esporte…');
  // Atletas premiados (conjuntos pequenos: a consulta é rápida). Bola de Ouro, Melhor do Mundo da FIFA,
  // campeões de Fórmula 1, MVP da NBA, Laureus.
  const atletas = (await talvez('atletas', `SELECT ?pLabel ?esporteLabel ?paisLabel WHERE { VALUES ?premio { wd:Q166177 wd:Q233454 wd:Q1968 wd:Q222047 wd:Q1052387 wd:Q2665924 }
    ?p wdt:P166 ?premio ; wdt:P641 ?esporte ; wdt:P27 ?pais ; wikibase:sitelinks ?l . FILTER(?l >= 45) ${ROTULO} }`)).filter((l) => bom(l.pLabel) && bom(l.esporteLabel) && bom(l.paisLabel));
  P.push(...montar('Esporte e Lazer', atletas, (l) => `Qual esporte ${l.pLabel} pratica ou praticou?`, 'esporteLabel', 'pLabel', 'atleta-esporte'));
  // País do atleta: nome comum e opções só entre países de hoje (sem "Alemanha Oriental" e afins).
  const atletasPais = atletas.map((l) => ({ ...l, pais: normPais(l.paisLabel) })).filter((l) => !/União Soviética|Iugoslávia|Tchecoslováquia/.test(l.pais));
  P.push(...montar('Esporte e Lazer', atletasPais, (l) => `De que país é ${l.pLabel}?`, 'pais', 'pLabel', 'atleta-pais'));
  const copas = (await talvez('copas', `SELECT ?cLabel ?campeaoLabel WHERE { ?c wdt:P3450 wd:Q19317 ; wdt:P1346 ?campeao . ${ROTULO} }`)).filter((l) => bom(l.cLabel) && bom(l.campeaoLabel));
  P.push(...montar('Esporte e Lazer', copas.map((l) => ({ ...l, campeao: l.campeaoLabel.replace(/^seleção (masculina )?(de futebol )?d[aoe]s? /i, '').replace(/ de futebol$/i, '') })), (l) => `Quem foi campeão da ${l.cLabel}?`, 'campeao', 'cLabel', 'copa'));
  const olimpiadas = (await talvez('olimpiadas', `SELECT ?oLabel ?cidadeLabel WHERE { ?o wdt:P31 wd:Q159821 ; wdt:P276 ?cidade . ${ROTULO} }`)).filter((l) => bom(l.oLabel) && bom(l.cidadeLabel));
  P.push(...montar('Esporte e Lazer', olimpiadas, (l) => `Em que cidade foram os ${l.oLabel}?`, 'cidadeLabel', 'oLabel', 'olimpiada'));

  console.log('Perguntas: variedades e Brasil…');
  const patrimonios = (await talvez('patrimonios', `SELECT ?lLabel ?paisLabel WHERE { ?lugar wdt:P1435 wd:Q9259 ; wdt:P17 ?pais ; wikibase:sitelinks ?l . FILTER(?l >= 55) ${ROTULO} }`)).filter((l) => bom(l.lLabel) && bom(l.paisLabel));
  P.push(...montar('Mundo', patrimonios, (l) => `Em que país fica ${l.lLabel}?`, 'paisLabel', 'lLabel', 'patrimonio'));
  // Só premiados muito conhecidos (antes eram 160, quase todos escritores que ninguém lembra).
  const nobel = (await talvez('nobel-famosos', `SELECT ?pLabel ?premioLabel WHERE { ?premio wdt:P279 wd:Q7191 . ?p wdt:P166 ?premio ; wikibase:sitelinks ?l . FILTER(?l >= 160) ${ROTULO} }`)).filter((l) => bom(l.pLabel) && bom(l.premioLabel));
  P.push(...montar('Variedades', nobel.map((l) => ({ ...l, area: l.premioLabel.replace(/^Prémio |^Prêmio /, 'Prêmio ') })), (l) => `${l.pLabel} ganhou qual prêmio?`, 'area', 'pLabel', 'nobel'));
  const estados = (await talvez('estados', `SELECT ?eLabel ?capLabel WHERE { ?e wdt:P31 wd:Q485258 ; wdt:P36 ?cap . ${ROTULO} }`)).filter((l) => bom(l.eLabel) && bom(l.capLabel));
  P.push(...montar('Mundo', estados, (l) => `Qual é a capital deste estado: ${l.eLabel}?`, 'capLabel', 'eLabel', 'capital-estado'));
  P.push(...montar('Mundo', estados.map((l) => ({ ...l, e2: l.eLabel })), (l) => `${l.capLabel} é a capital de qual estado?`, 'e2', 'capLabel', 'estado-da-capital'));
  const cidades = (await talvez('cidades', `SELECT ?cLabel ?eLabel WHERE { ?c wdt:P31 wd:Q3184121 ; wdt:P1082 ?pop ; wdt:P131 ?e . ?e wdt:P31 wd:Q485258 . FILTER(?pop >= 300000) ${ROTULO} }`)).filter((l) => bom(l.cLabel) && bom(l.eLabel));
  P.push(...montar('Mundo', cidades, (l) => `Em que estado fica a cidade de ${l.cLabel}?`, 'eLabel', 'cLabel', 'cidade-estado'));
  const presidentes = (await talvez('presidentes', `SELECT ?pLabel ?inicio WHERE { ?p p:P39 ?st . ?st ps:P39 wd:Q4254005 ; pq:P580 ?inicio . ${ROTULO} }`)).filter((l) => bom(l.pLabel));
  const pres = presidentes.map((l) => ({ p: l.pLabel, ano: l.inicio.slice(0, 4) })).filter((l) => Number(l.ano) >= 1930);
  P.push(...montar('Sociedade', pres, (l) => `Quem tomou posse como presidente do Brasil em ${l.ano}?`, 'p', 'ano', 'presidente'));

  console.log('Perguntas: música, idiomas, elenco…');
  const bandas = (await talvez('bandas', `SELECT ?bLabel ?pLabel ?l WHERE { VALUES ?t { wd:Q215380 wd:Q5741069 wd:Q9212979 wd:Q216337 wd:Q641066 wd:Q2088357 } ?b wdt:P31 ?t ; wdt:P495 ?p ; wikibase:sitelinks ?l . FILTER(?l >= 60) ${ROTULO} }`))
    .filter((l) => bom(l.bLabel) && bom(l.pLabel) && !['Lordi', 'Kara'].includes(l.bLabel)).map((l) => ({ ...l, pais: normPais(l.pLabel) }));
  const vezesPais = new Map();
  for (const l of bandas) vezesPais.set(l.pais, (vezesPais.get(l.pais) ?? 0) + 1);
  // Opções erradas só entre países com mais de uma banda famosa (sem "União Soviética" e afins).
  P.push(...montar('Artes e Entretenimento', bandas, (l) => `De que país é a banda ${l.bLabel}?`, 'pais', 'bLabel', 'banda-pais')
    .map((q) => ({ ...q, pool: q.pool.filter((c) => vezesPais.get(c) >= 2) })).filter((q) => q.pool.length >= 3));
  const ARTISTAS = { Q36153: 'Beyoncé', Q19848: 'Lady Gaga', Q2831: 'Michael Jackson' };
  const albuns = (await talvez('albuns', `SELECT ?aLabel ?artLabel ?l WHERE { ?a wdt:P31 wd:Q482994 ; wdt:P175 ?art ; wikibase:sitelinks ?l . FILTER(?l >= 45) ${ROTULO} }`))
    .map((l) => ({ ...l, art: ARTISTAS[l.artLabel] ?? l.artLabel }))
    .filter((l) => bom(l.aLabel) && bom(l.art) && l.art !== 'Lordi' && !l.aLabel.toLowerCase().includes(l.art.toLowerCase()));
  // Só artistas com dois álbuns ou mais (tira músicos convidados que aparecem como intérpretes).
  const vezesArt = new Map();
  for (const l of albuns) vezesArt.set(l.art, (vezesArt.get(l.art) ?? 0) + 1);
  albuns.splice(0, albuns.length, ...albuns.filter((l) => vezesArt.get(l.art) >= 2));
  P.push(...montar('Artes e Entretenimento', albuns, (l) => `Qual artista lançou o álbum "${l.aLabel}"?`, 'art', 'aLabel', 'album'));
  // Língua oficial: só países com uma língua oficial, com o nome da língua padronizado ("língua húngara" → "Húngaro").
  const nomeLingua = (s) => {
    const longa = /^língua /i.test(s);
    let n = s.replace(/^língua /i, '');
    if (longa) n = n.replace(/esa$/, 'ês').replace(/ã$/, 'ão').replace(/([^t]|[^i]t)a$/, '$1o');
    return corrigir(maiuscula(({ banglo: 'bengali', bangla: 'bengali' })[n] ?? n));
  };
  const idiomas = (await talvez('idiomas', `SELECT ?pLabel ?idLabel ?l WHERE { ?p wdt:P31 wd:Q3624078 ; wdt:P37 ?id ; wikibase:sitelinks ?l . FILTER(?l >= 150) ${ROTULO} }`))
    .filter((l) => bom(l.pLabel) && bom(l.idLabel)).map((l) => ({ ...l, lingua: nomeLingua(l.idLabel), pais: normPais(l.pLabel) }));
  // Só países com uma língua oficial; assim as opções são línguas nacionais conhecidas.
  const linguasPorPais = new Map();
  for (const l of idiomas) linguasPorPais.set(l.pais, (linguasPorPais.get(l.pais) ?? 0) + 1);
  idiomas.splice(0, idiomas.length, ...idiomas.filter((l) => linguasPorPais.get(l.pais) === 1));
  // Opções erradas só entre línguas de países bem conhecidos.
  const linguasConhecidas = new Set(idiomas.filter((l) => Number(l.l) >= 340).map((l) => l.lingua));
  P.push(...montar('Sociedade', idiomas, (l) => `Qual é a língua oficial deste país: ${l.pais}?`, 'lingua', 'pais', 'lingua-oficial')
    .map((q) => ({ ...q, pool: q.pool.filter((x) => linguasConhecidas.has(x)) })).filter((q) => q.pool.length >= 3));
  // Elenco dos filmes famosos (sem as participações rápidas de Stan Lee e Hitchcock).
  const FORA = new Set(['Stan Lee', 'Alfred Hitchcock']);
  const porAtor = new Map();
  for (const f of listaFilmes.slice(0, 500)) for (const a of f.elenco) if (!FORA.has(a)) { if (!porAtor.has(a)) porAtor.set(a, []); porAtor.get(a).push(f.titulo); }
  const atores = [...porAtor.entries()].filter(([, fs]) => fs.length >= 3);
  const nomesAtores = atores.map(([a]) => a);
  for (const [ator, fs] of atores) {
    const tres = fs.slice(0, 3);
    const noElenco = new Set(listaFilmes.filter((f) => tres.includes(f.titulo)).flatMap((f) => f.elenco));
    const pool = nomesAtores.filter((n) => !noElenco.has(n));
    if (pool.length >= 3) P.push({ c: 'Artes e Entretenimento', p: `Quem atuou em "${tres[0]}", "${tres[1]}" e "${tres[2]}"?`, r: ator, pool, t: 'ator-filmes' });
  }
  for (const f of listaFilmes.slice(0, 150)) {
    const elenco = f.elenco.filter((a) => !FORA.has(a));
    if (!elenco.length) continue;
    const pool = nomesAtores.filter((n) => !f.elenco.includes(n));
    P.push({ c: 'Artes e Entretenimento', p: `Quem está no elenco principal de "${f.titulo}" (${f.ano})?`, r: elenco[0], pool, t: 'elenco' });
  }

  const final = sortearErradas(P);
  const porCategoria = {};
  for (const q of final) porCategoria[q.c] = (porCategoria[q.c] ?? 0) + 1;
  console.log('Perguntas por categoria:', porCategoria);
  return final;
}

await mkdir(saida, { recursive: true });
const arqFilmes = join(saida, 'filmes.json');
const { existsSync, readFileSync } = await import('node:fs');
let listaFilmes;
if (existsSync(arqFilmes) && !process.argv.includes('--filmes')) {
  listaFilmes = JSON.parse(readFileSync(arqFilmes, 'utf8'));
  // Títulos brasileiros acrescentados depois do download também valem aqui.
  const titulos = new Map(readFileSync(join(raiz, 'tools', 'dados', 'filmes', 'titulos.txt'), 'utf8').split('\n')
    .filter((x) => x.includes('|') && !x.startsWith('#')).map((x) => x.split('|').map((y) => y.trim())));
  for (const f of listaFilmes) { const t = titulos.get(f.titulo); if (t && t !== '=') f.titulo = t; }
  await writeFile(arqFilmes, JSON.stringify(listaFilmes));
  console.log('Reaproveitando', listaFilmes.length, 'filmes (use --filmes para baixar de novo)');
} else {
  listaFilmes = await filmes();
  await writeFile(arqFilmes, JSON.stringify(listaFilmes));
}
console.log(listaFilmes.length, 'filmes completos');
const modelos = anotar(await perguntas(listaFilmes));
// Os modelos ficam guardados no repositório: o banco pode ser remontado (montar.mjs) sem consultar o Wikidata.
await mkdir(join(raiz, 'tools', 'dados', 'gerado'), { recursive: true });
await writeFile(join(raiz, 'tools', 'dados', 'gerado', 'wikidata.json'), JSON.stringify(modelos));
const porTipo = {};
for (const q of modelos) porTipo[q.t] = (porTipo[q.t] ?? 0) + 1;
console.log(modelos.length, 'perguntas de modelo em', Object.keys(porTipo).length, 'tipos');
await montarBanco();
