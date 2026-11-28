// Monta o banco de conhecimento em SQLite (data/conhecimento/banco.sqlite), juntando:
//  - modelos do Wikidata (tools/dados/gerado/wikidata.json, feito por wikidata.mjs; CC0)
//  - perguntas escritas à mão (tools/dados/curadas/*.txt; do projeto)
//  - perguntas com imagem (bandeira e contorno; só apontam para o país)
//  - perguntas traduzidas do OpenTriviaQA e do Open Trivia DB (tools/dados/traducoes/*.txt; CC BY-SA 4.0)
// Por misturar fontes CC BY-SA, o arquivo inteiro sai sob CC BY-SA 4.0 (ver data/conhecimento/LICENCA.md).
//
// Tabelas (dados repetidos entre elas de propósito, cada uma pronta para um uso):
//  - perguntas: todas, com a fonte (o id das traduzidas aponta para a pergunta original)
//  - quiz:      as do Perguntas por Categoria
//  - milhao:    as do Rumo ao Milhão, por nota
//  - cruzadas:  resposta de uma palavra (sem acento) e a dica curta, para as palavras cruzadas
//  - fontes:    de onde veio cada pergunta, com a licença
//
// Uso: node tools/dados/montar.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import initSqlJs from 'sql.js';
import { dicasDoBanco, juntar, lerCuradas, lerTraducoes, perguntasComImagem } from './banco.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arqModelos = join(raiz, 'tools', 'dados', 'gerado', 'wikidata.json');
const saida = join(raiz, 'data', 'conhecimento', 'banco.sqlite');

export const FONTES = [
  { id: 'wikidata', nome: 'Wikidata', licenca: 'CC0 1.0', url: 'https://www.wikidata.org' },
  { id: 'curadas', nome: 'Jogos Abertos (escritas à mão)', licenca: 'GPL-3.0-or-later', url: 'https://github.com/AndrExAgris/jogos-abertos' },
  { id: 'imagens', nome: 'Jogos Abertos (bandeiras e contornos)', licenca: 'GPL-3.0-or-later', url: 'https://github.com/AndrExAgris/jogos-abertos' },
  { id: 'otqa', nome: 'OpenTriviaQA (tradução)', licenca: 'CC BY-SA 4.0', url: 'https://github.com/uberspot/OpenTriviaQA' },
  { id: 'otdb', nome: 'Open Trivia Database (tradução)', licenca: 'CC BY-SA 4.0', url: 'https://opentdb.com' },
];

export async function montar() {
  if (!existsSync(arqModelos)) throw new Error('Falta tools/dados/gerado/wikidata.json: rode node tools/dados/wikidata.mjs');
  const modelos = JSON.parse(readFileSync(arqModelos, 'utf8')).map((q) => ({ ...q, fonte: 'wikidata' }));
  const curadas = lerCuradas();
  const traducoes = lerTraducoes();
  const imagens = perguntasComImagem().map((q) => ({ ...q, fonte: 'imagens' }));
  const lista = juntar(modelos, curadas.perguntas.map((q) => ({ ...q, fonte: 'curadas' })), imagens, traducoes.perguntas);
  const dicas = dicasDoBanco(modelos, [...curadas.dicas, ...traducoes.dicas]);

  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run(`
    CREATE TABLE fontes (id TEXT PRIMARY KEY, nome TEXT NOT NULL, licenca TEXT NOT NULL, url TEXT NOT NULL);
    CREATE TABLE perguntas (id TEXT PRIMARY KEY, categoria TEXT NOT NULL, tipo TEXT NOT NULL, nota INTEGER NOT NULL,
      pergunta TEXT NOT NULL, certa TEXT NOT NULL, e1 TEXT NOT NULL, e2 TEXT NOT NULL, e3 TEXT NOT NULL,
      img_tipo TEXT, img_pais TEXT, fonte TEXT NOT NULL REFERENCES fontes(id));
    CREATE TABLE quiz (id TEXT PRIMARY KEY, categoria TEXT NOT NULL, tipo TEXT NOT NULL, nota INTEGER NOT NULL,
      pergunta TEXT NOT NULL, certa TEXT NOT NULL, e1 TEXT NOT NULL, e2 TEXT NOT NULL, e3 TEXT NOT NULL, img_tipo TEXT, img_pais TEXT);
    CREATE TABLE milhao (id TEXT PRIMARY KEY, nota INTEGER NOT NULL, categoria TEXT NOT NULL, tipo TEXT NOT NULL,
      pergunta TEXT NOT NULL, certa TEXT NOT NULL, e1 TEXT NOT NULL, e2 TEXT NOT NULL, e3 TEXT NOT NULL, img_tipo TEXT, img_pais TEXT);
    CREATE TABLE cruzadas (resposta TEXT PRIMARY KEY, dica TEXT NOT NULL);
  `);
  const insFonte = db.prepare('INSERT INTO fontes VALUES (?,?,?,?)');
  for (const f of FONTES) insFonte.run([f.id, f.nome, f.licenca, f.url]);
  insFonte.free();

  const insP = db.prepare('INSERT INTO perguntas VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
  const insQ = db.prepare('INSERT INTO quiz VALUES (?,?,?,?,?,?,?,?,?,?,?)');
  const insM = db.prepare('INSERT INTO milhao VALUES (?,?,?,?,?,?,?,?,?,?,?)');
  db.run('BEGIN');
  const ids = new Set();
  for (const q of lista) {
    let id = q.id ?? `${q.fonte}:${hash(q.img ? `${q.p}#${q.img.pais}` : q.p)}`;
    while (ids.has(id)) id += '+';
    ids.add(id);
    const img = [q.img?.tipo ?? null, q.img?.pais ?? null];
    insP.run([id, q.c, q.t ?? 'outro', q.d ?? 3, q.p, q.r, ...q.e, ...img, q.fonte]);
    insQ.run([id, q.c, q.t ?? 'outro', q.d ?? 3, q.p, q.r, ...q.e, ...img]);
    insM.run([id, q.d ?? 3, q.c, q.t ?? 'outro', q.p, q.r, ...q.e, ...img]);
  }
  const insC = db.prepare('INSERT INTO cruzadas VALUES (?,?)');
  for (const [r, d] of dicas) insC.run([r, d]);
  db.run('COMMIT');
  [insP, insQ, insM, insC].forEach((s) => s.free());
  db.run('CREATE INDEX quiz_categoria ON quiz(categoria); CREATE INDEX milhao_nota ON milhao(nota);');
  db.run('VACUUM');
  const bytes = db.export();
  db.close();
  writeFileSync(saida, bytes);

  const porCat = {}, porFonte = {};
  for (const q of lista) { porCat[q.c] = (porCat[q.c] ?? 0) + 1; porFonte[q.fonte] = (porFonte[q.fonte] ?? 0) + 1; }
  console.log(`${lista.length} perguntas, ${dicas.length} dicas de cruzada, ${(bytes.length / 1048576).toFixed(1)} MB`);
  console.log('por categoria:', porCat);
  console.log('por fonte:', porFonte);
  return { lista, dicas };
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await montar();
