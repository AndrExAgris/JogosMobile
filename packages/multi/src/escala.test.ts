import { describe, expect, it } from 'vitest';
import { partidaComBots } from './bots.ts';
import { doisEixosMulti, termometroMulti } from './jogos/index.ts';
import { pontosEixos, pontosTermometro, FAIXA } from '@ja/nucleo-trivia/escala';

describe('Termômetro e Dois Eixos', () => {
  it('pontuação por faixas e anéis', () => {
    expect(pontosTermometro(0.5, 0.5)).toBe(3);
    expect(pontosTermometro(0.5, 0.5 + FAIXA)).toBe(2);
    expect(pontosTermometro(0.5, 0.5 + 2 * FAIXA)).toBe(1);
    expect(pontosTermometro(0.5, 0.5 + 3 * FAIXA)).toBe(0);
    expect(pontosEixos({ x: 0.5, y: 0.5 }, { x: 0.52, y: 0.5 })).toBe(3);
    expect(pontosEixos({ x: 0.5, y: 0.5 }, { x: 0.9, y: 0.9 })).toBe(0);
  });
  it('partidas inteiras com robôs, com e sem quedas', () => {
    for (const jogo of [termometroMulti, doisEixosMulti]) for (let i = 0; i < 6; i++) {
      const r = partidaComBots({ jogo, jogadores: 2 + (i % 4), semente: `e${i}`, quedas: i % 2 ? 0.1 : 0 });
      expect(r.fim).not.toBeNull();
    }
  });
  it('quem dá a dica não palpita; o dador ganha a média dos palpites', () => {
    let e = termometroMulti.setup(3, { modo: 'frases', voltas: '1' }, 's');
    expect(e.rodadas.length).toBe(3);
    expect('erro' in termometroMulti.aplicarAcao(e, 1, { tipo: 'dei-dica' })).toBe(true);
    e = (termometroMulti.aplicarAcao(e, 0, { tipo: 'dei-dica' }) as { estado: typeof e }).estado;
    expect('erro' in termometroMulti.aplicarAcao(e, 0, { tipo: 'palpite', valor: 0.5 })).toBe(true);
    const alvo = e.rodadas[0].alvo as number;
    e = (termometroMulti.aplicarAcao(e, 1, { tipo: 'palpite', valor: alvo }) as { estado: typeof e }).estado;
    e = (termometroMulti.aplicarAcao(e, 2, { tipo: 'palpite', valor: alvo > 0.5 ? 0 : 1 }) as { estado: typeof e }).estado;
    expect(e.fase).toBe('revelado');
    expect(e.ganhos).toEqual([2, 3, 0]);
  });
});

import { coresMulti } from './jogos/index.ts';
import { CORES, pontosMarca, distancia, COLUNAS } from '@ja/nucleo-trivia/cores';
describe('Pistas de Cor', () => {
  it('grade com cores distintas e pontos por distância', () => {
    expect(new Set(CORES).size).toBe(CORES.length);
    expect(pontosMarca(30, 30)).toBe(3);
    expect(pontosMarca(30, 31)).toBe(1);
    expect(pontosMarca(30, 31 + COLUNAS)).toBe(1);
    expect(pontosMarca(30, 30 + 2 * COLUNAS)).toBe(0);
    expect(distancia(0, 3 * COLUNAS + 3)).toBe(3);
  });
  it('partidas inteiras com robôs', () => {
    for (let i = 0; i < 6; i++) expect(partidaComBots({ jogo: coresMulti, jogadores: 3 + (i % 4), semente: `c${i}`, quedas: i % 2 ? 0.1 : 0 }).fim).not.toBeNull();
  });
});

import { de1a10Multi } from './jogos/index.ts';
describe('De 1 a 10', () => {
  it('números sem repetir, ordem certa pontua e partidas terminam', () => {
    let e = de1a10Multi.setup(4, { voltas: '1' }, 'z');
    const r = e.rodadas[0];
    const nums = r.numeros.filter((x) => x !== null);
    expect(new Set(nums).size).toBe(3);
    const certa = [0, 1, 2, 3].filter((i) => i !== r.mestre).sort((a, b) => r.numeros[a]! - r.numeros[b]!);
    e = (de1a10Multi.aplicarAcao(e, r.mestre, { tipo: 'ordem', assentos: certa }) as { estado: typeof e }).estado;
    expect(e.ganhos[r.mestre]).toBe(6);
    expect(e.ganhos[certa[0]]).toBe(2);
    // Trocar os dois primeiros: cada um fica a uma posição da certa.
    let f = de1a10Multi.setup(4, { voltas: '1' }, 'z');
    f = (de1a10Multi.aplicarAcao(f, r.mestre, { tipo: 'ordem', assentos: [certa[1], certa[0], certa[2]] }) as { estado: typeof f }).estado;
    expect(f.ganhos[r.mestre]).toBe(4);
    expect(f.ganhos[certa[0]]).toBe(1);
    for (let i = 0; i < 6; i++) expect(partidaComBots({ jogo: de1a10Multi, jogadores: 3 + (i % 5), semente: `d${i}`, quedas: i % 2 ? 0.1 : 0 }).fim).not.toBeNull();
  });
});
