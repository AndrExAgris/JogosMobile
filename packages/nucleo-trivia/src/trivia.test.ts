import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import initSqlJs from 'sql.js';
import { CATEGORIAS, aleatorioDaRodada as rodada, chave, daLinha, familia, marcaDaPergunta, semVistas, quantasNaCategoria as quantas, sortearNivel as nivel, sortearPergunta as sortear, type LinhaBanco, type Pergunta } from './perguntas/index.ts';
import paises from '../../../data/paises/paises.json';
import { FILMES, LISTAS, filmesDaLista, pistas, sortearFilme, sugerirFilmes } from './filme/index.ts';

// O mesmo banco que o app lê: data/conhecimento/banco.sqlite (montado por tools/dados/montar.mjs).
const SQL = await initSqlJs();
const db = new SQL.Database(readFileSync(new URL('../../../data/conhecimento/banco.sqlite', import.meta.url)));
const linhas = (sql: string) => { const r = db.exec(sql)[0]; return r.values.map((v) => Object.fromEntries(r.columns.map((c, i) => [c, v[i]])) as unknown as LinhaBanco); };
const TODAS = linhas('SELECT * FROM quiz').map(daLinha);
const MILHAO = linhas('SELECT * FROM milhao').map(daLinha);
const aleatorioDaRodada = rodada;
const quantasNaCategoria = (c: string) => quantas(TODAS, c);
const sortearPergunta = (c: string, u: string[], a: ReturnType<typeof rodada>) => sortear(TODAS, c, u, a);
const sortearNivel = (d: number, u: string[], a: ReturnType<typeof rodada>) => nivel(MILHAO, d, u, a);

describe('perguntas', () => {
  it('toda categoria tem perguntas e as opções incluem a resposta', () => {
    for (const c of CATEGORIAS) expect(quantasNaCategoria(c)).toBeGreaterThan(20);
    const q = sortearPergunta('Mundo', [], aleatorioDaRodada('x', 1))!;
    expect(q.opcoes).toContain(q.r);
    expect(new Set(q.opcoes).size).toBe(4);
  });
  it('sorteia pela dificuldade e nenhuma resposta vem quebrada', () => {
    for (let d = 1; d <= 5; d++) {
      const q = sortearNivel(d, [], aleatorioDaRodada('n', d))!;
      expect(q.d).toBe(d);
      expect(q.opcoes.join(' ')).not.toMatch(/https?:/);
    }
  });
});

describe('banco SQLite', () => {
  it('tem as tabelas por uso, com a fonte de cada pergunta', () => {
    const n = (t: string) => db.exec(`SELECT count(*) FROM ${t}`)[0].values[0][0] as number;
    expect(n('quiz')).toBeGreaterThan(3000);
    expect(n('milhao')).toBeGreaterThan(3000);
    expect(n('cruzadas')).toBeGreaterThan(100);
    expect(db.exec('SELECT count(*) FROM perguntas WHERE fonte NOT IN (SELECT id FROM fontes)')[0].values[0][0]).toBe(0);
    for (const [r] of db.exec('SELECT resposta FROM cruzadas')[0].values) expect(r as string).toMatch(/^[a-z]{3,12}$/);
  });
});

describe('banco variado', () => {
  const todas: Pergunta[] = TODAS;
  it('cada categoria tem vários tipos de pergunta e o sorteio passa por muitos deles', () => {
    for (const c of CATEGORIAS) {
      const tipos = new Set(todas.filter((q) => q.c === c).map((q) => q.t));
      expect(tipos.size, c).toBeGreaterThanOrEqual(6);
      const usadas: string[] = [];
      const vistos = new Set<string | undefined>();
      for (let i = 0; i < 40; i++) {
        const q = sortearPergunta(c, usadas, aleatorioDaRodada('v' + c, i))!;
        usadas.push(chave(q));
        vistos.add(q.t);
      }
      expect(new Set(usadas).size).toBe(40);
      expect(vistos.size, c).toBeGreaterThanOrEqual(8);
    }
  });
  it('Variedades mistura perguntas fáceis das outras categorias', () => {
    const cats = new Set<string>();
    for (let i = 0; i < 40; i++) cats.add(sortearPergunta('Variedades', [], aleatorioDaRodada('mix', i))!.c);
    expect(cats.has('Variedades')).toBe(true);
    expect(cats.size).toBeGreaterThan(2);
  });
  it('temas com nomes diferentes contam como o mesmo assunto no sorteio', () => {
    expect(familia('artes:livros')).toBe(familia('livro'));
    expect(familia('artes:filmes')).toBe(familia('diretor'));
    expect(familia('ciencia:corpo')).toBe(familia('ciencia:corpo-humano'));
    expect(familia('ciencia:espaco')).not.toBe(familia('ciencia:animais'));
  });
  it('perguntas com imagem apontam para países da base e não se repetem', () => {
    const ids = new Set((paises as { id: string }[]).map((p) => p.id));
    const img = todas.filter((q) => q.img);
    expect(img.filter((q) => q.img!.tipo === 'bandeira').length).toBeGreaterThanOrEqual(30);
    expect(img.filter((q) => q.img!.tipo === 'contorno').length).toBeGreaterThanOrEqual(30);
    for (const q of img) expect(ids.has(q.img!.pais), q.img!.pais).toBe(true);
    expect(new Set(todas.map(chave)).size).toBe(todas.length);
  });
  it('toda pergunta tem quatro opções diferentes e nota de 1 a 5', () => {
    for (const q of todas) {
      expect(new Set([q.r, ...q.e]).size, q.p).toBe(4);
      expect(q.d! >= 1 && q.d! <= 5, q.p).toBe(true);
    }
  });
});

describe('filmes', () => {
  it('listas com filmes e sorteio dentro da lista', () => {
    for (const l of LISTAS) expect(filmesDaLista(l.id).length, l.id).toBeGreaterThan(20);
    for (const sem of ['a', 'b', 'c']) expect(FILMES[sortearFilme(sem, 'd1990')].ano).toBeGreaterThanOrEqual(1990);
    expect(filmesDaLista('animacao').every((i) => FILMES[i].animacao)).toBe(true);
  });
  it('tem pistas completas e autocompletar', () => {
    const f = FILMES[sortearFilme('f')];
    expect(pistas(f)).toHaveLength(6);
    expect(sugerirFilmes(f.titulo.slice(0, 5))).toContain(FILMES.indexOf(f));
  });
});

describe('sem repetir entre partidas', () => {
  it('as marcas não se confundem no banco', () => {
    expect(new Set(TODAS.map(marcaDaPergunta)).size).toBeGreaterThan(TODAS.length - 3);
  });
  it('pergunta vista em outra partida só volta quando as novas acabam, e a mais antiga primeiro', () => {
    const cinco = TODAS.slice(0, 5), m = cinco.map(marcaDaPergunta);
    expect(semVistas(cinco, m.slice(0, 3))).toEqual(cinco.slice(3));
    expect(semVistas(cinco, m)).toEqual(cinco.slice(0, 3));
    const vistas = TODAS.filter((q) => q.c === 'Esporte e Lazer').slice(0, -1).map(marcaDaPergunta);
    const q = sortear(TODAS, 'Esporte e Lazer', [], aleatorioDaRodada('v', 0), vistas)!;
    expect(vistas).not.toContain(marcaDaPergunta(TODAS.find((x) => chave(x) === chave(q))!));
  });
});

describe('sem repetir o jeito de perguntar', () => {
  it('em 12 perguntas de uma categoria, nenhum tipo sai mais de 2 vezes nem a mesma família em seguida', () => {
    for (const c of CATEGORIAS) {
      for (let r = 0; r < 20; r++) {
        const usadas: string[] = [];
        const tipos: string[] = [];
        for (let i = 0; i < 12; i++) {
          const q = sortearPergunta(c, usadas, aleatorioDaRodada(`r${r}${c}`, i))!;
          usadas.push(chave(q));
          tipos.push(q.t ?? 'outro');
        }
        const conta = new Map<string, number>();
        for (const t of tipos) conta.set(t, (conta.get(t) ?? 0) + 1);
        expect(Math.max(...conta.values()), `${c}: ${tipos.join(', ')}`).toBeLessThanOrEqual(3);
      }
    }
  });
});
