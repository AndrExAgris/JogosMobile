/*
 * Banco de conhecimento em SQLite (data/conhecimento/banco.sqlite, CC BY-SA 4.0), lido com o sql.js
 * (SQLite compilado para WebAssembly, MIT). O arquivo vem junto com o app, então funciona sem internet.
 * Só é carregado quando um jogo de conhecimento pede, e uma vez só.
 */
import type { Database, SqlValue } from 'sql.js';
import initSqlJs from 'sql.js/dist/sql-wasm.js';
import urlWasm from 'sql.js/dist/sql-wasm.wasm?url';
import urlBanco from '../../../../data/conhecimento/banco.sqlite?url';
import { daLinha, type LinhaBanco, type Pergunta } from '@ja/nucleo-trivia/perguntas';

let aberto: Promise<Database> | null = null;

export function abrirBanco(): Promise<Database> {
  aberto ??= (async () => {
    const [SQL, bytes] = await Promise.all([
      initSqlJs({ locateFile: () => urlWasm }),
      fetch(urlBanco).then((r) => {
        if (!r.ok) throw new Error(`Banco de perguntas: ${r.status}`);
        return r.arrayBuffer();
      }),
    ]);
    return new SQL.Database(new Uint8Array(bytes));
  })().catch((e) => {
    aberto = null; // tenta de novo na próxima vez
    throw e;
  });
  return aberto;
}

/** Roda uma consulta e devolve as linhas como objetos. */
export async function consultar<T = Record<string, SqlValue>>(sql: string, params: SqlValue[] = []): Promise<T[]> {
  const db = await abrirBanco();
  const st = db.prepare(sql);
  st.bind(params);
  const r: T[] = [];
  while (st.step()) r.push(st.getAsObject() as T);
  st.free();
  return r;
}

const cache = new Map<string, Promise<unknown>>();
function lembrar<T>(chave: string, f: () => Promise<T>): Promise<T> {
  if (!cache.has(chave)) cache.set(chave, f().catch((e) => { cache.delete(chave); throw e; }));
  return cache.get(chave) as Promise<T>;
}

/** Perguntas do Perguntas por Categoria (tabela `quiz`). */
export const perguntasDoQuiz = () => lembrar('quiz', async () => (await consultar<LinhaBanco>('SELECT * FROM quiz')).map(daLinha) as Pergunta[]);
/** Perguntas do Rumo ao Milhão (tabela `milhao`). */
export const perguntasDoMilhao = () => lembrar('milhao', async () => (await consultar<LinhaBanco>('SELECT * FROM milhao')).map(daLinha) as Pergunta[]);
/** Dicas de conhecimento para as palavras cruzadas (tabela `cruzadas`): [resposta sem acento, dica]. */
export const dicasDeCruzada = () => lembrar('cruzadas', async () => (await consultar<{ resposta: string; dica: string }>('SELECT resposta, dica FROM cruzadas')).map((l) => [l.resposta, l.dica] as [string, string]));
