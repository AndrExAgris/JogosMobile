import { describe, expect, it } from 'vitest';
import { partidaComBots } from './bots.ts';
import { doisEixosMulti, termometroMulti } from './jogos/index.ts';
import { pontosEixos, pontosTermometro, FAIXA } from '@ja/nucleo-trivia/escala';

describe('Termômetro e Dois Eixos', () => {
  it('pontuação por faixas e anéis', () => {
    expect(pontosTermometro(0.5, 0.5)).toBe(4);
    expect(pontosTermometro(0.5, 0.5 + FAIXA)).toBe(3);
    expect(pontosTermometro(0.5, 0.5 + 2 * FAIXA)).toBe(2);
    expect(pontosTermometro(0.5, 0.5 + 3 * FAIXA)).toBe(1);
    expect(pontosTermometro(0.5, 0.5 + 4 * FAIXA)).toBe(0);
    expect(pontosEixos({ x: 0.5, y: 0.5 }, { x: 0.52, y: 0.5 })).toBe(4);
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
    expect(e.ganhos).toEqual([2, 4, 0]);
  });
});
