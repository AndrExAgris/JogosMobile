// Lista as perguntas em inglês que ainda faltam traduzir (nem traduzidas nem recusadas),
// depois de um filtro automático que tira o que não serve para o público brasileiro.
//
// Uso: node tools/dados/fontes/pendentes.mjs <otdb|otqa> [categoria da fonte] [quantas=80] [pular=0]
//      node tools/dados/fontes/pendentes.mjs resumo      (quantas faltam por fonte e categoria)
// Saída, uma por linha: id | dificuldade da fonte | pergunta | certa | errada | errada | errada
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerOpenTDB, lerOpenTriviaQA } from './ler.mjs';

const pastaTrad = join(dirname(fileURLToPath(import.meta.url)), '..', 'traducoes');

/** Ids já resolvidos: traduzidos (primeiro campo das linhas) ou recusados (recusadas.txt, um id por linha). */
export function resolvidos() {
  const r = new Set();
  if (!existsSync(pastaTrad)) return r;
  for (const arq of readdirSync(pastaTrad).filter((a) => a.endsWith('.txt'))) {
    for (const l of readFileSync(join(pastaTrad, arq), 'utf8').split('\n')) {
      const m = /^(ot(?:qa|db):[0-9a-f]{10})/.exec(l.trim());
      if (m) r.add(m[1]);
    }
  }
  return r;
}

// Categorias que quase só têm assunto americano ou de nicho (TV, celebridades, games, anime...).
const CATEGORIAS_FORA = new Set([
  'television', 'celebrities', 'newest', 'rated', 'video-games', 'entertainment',
  'Entertainment: Television', 'Entertainment: Video Games', 'Entertainment: Japanese Anime & Manga', 'Entertainment: Comics',
  'Entertainment: Cartoon & Animations', 'Entertainment: Musicals & Theatres', 'Celebrities', 'Entertainment: Board Games',
]);
// Assuntos americanos ou locais demais.
const LOCAL = /\b(U\.?S\.?A?|United States|America[ns]?|NFL|NBA|MLB|NHL|NCAA|Super ?Bowl|World Series|Congress|Senat|Governor|state of|Canad|Texas|California|Florida|New York|Washington|Chicago|Boston|Ohio|Virginia|Carolina|Georgia|Michigan|Kentucky|Tennessee|Alabama|Oregon|Arizona|Nevada|Iowa|Utah|Missouri|Indiana|Illinois|Minnesota|Wisconsin|Kansas|Oklahoma|Louisiana|Mississippi|Arkansas|Nebraska|Dakota|Montana|Wyoming|Idaho|Colorado|Vermont|Maine|Hampshire|Jersey|Pennsylvania|Maryland|Delaware|Connecticut|Massachusetts|Rhode|Alaska|Hawaii|Civil War|Confedera|Thanksgiving|Medicare|Broadway|Emmy|Grammy|Billboard|Oprah|Saturday Night|sitcom|soap opera|baseball|American football|touchdown|quarterback|hockey|NASCAR|Little League|Ivy League|high school|county|ZIP|dollar bill|cents?\b|Wal-?Mart|Budweiser|Hershey|Kellogg)/i;
// Perguntas que dependem do inglês (letras, palavras, rimas, siglas...).
const IDIOMA = /\b(word|words|rhym|spell|letter|letters|anagram|abbreviat|acronym|stands? for|pun|synonym|plural|pronounc|vowel|syllable|slang|idiom|phrase|English name|in English|what does .* mean)\b/i;
const OPCAO_RUIM = /^(all|none|both|neither) (of )?(the )?(above|these|them)?$/i;

export function filtrar(q) {
  if (CATEGORIAS_FORA.has(q.cat)) return 'categoria';
  if (q.e.length !== 3) return 'opções';
  if (q.p.length > 220 || q.p.length < 12) return 'tamanho';
  const tudo = [q.p, q.r, ...q.e].join(' | ');
  if (LOCAL.test(tudo)) return 'local';
  if (IDIOMA.test(q.p)) return 'idioma';
  if ([q.r, ...q.e].some((o) => OPCAO_RUIM.test(o.trim()))) return 'opção ruim';
  if ([q.r, ...q.e].some((o) => o.length > 70)) return 'opção longa';
  return null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [fonte = 'resumo', cat, quantas = '80', pular = '0'] = process.argv.slice(2);
  const feitos = resolvidos();
  const ler = (f) => (f === 'otdb' ? lerOpenTDB() : lerOpenTriviaQA());
  if (fonte === 'resumo') {
    for (const f of ['otdb', 'otqa']) {
      const porCat = {};
      let motivos = {};
      for (const q of ler(f)) {
        const m = filtrar(q);
        if (m) { motivos[m] = (motivos[m] ?? 0) + 1; continue; }
        const c = (porCat[q.cat] ??= [0, 0]);
        if (feitos.has(q.id)) c[1]++; else c[0]++;
      }
      console.log(`\n${f}: (faltam, feitas) por categoria; recusadas no filtro:`, motivos);
      for (const [c, [a, b]] of Object.entries(porCat).sort((x, y) => y[1][0] - x[1][0])) console.log(`  ${c}: ${a} faltam, ${b} feitas`);
    }
  } else {
    const vistos = new Set();
    const lista = ler(fonte).filter((q) => (!cat || q.cat === cat) && !filtrar(q) && !feitos.has(q.id) && !vistos.has(q.id) && vistos.add(q.id));
    for (const q of lista.slice(Number(pular), Number(pular) + Number(quantas))) {
      console.log([q.id, q.dif ?? '-', q.p, q.r, ...q.e].join(' | '));
    }
    process.stderr.write(`${lista.length} pendentes${cat ? ` em ${cat}` : ''}\n`);
  }
}
