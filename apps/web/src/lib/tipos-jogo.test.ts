import { describe, expect, it } from 'vitest';
import { resumir, type EstatisticasJogo, type Registro } from './estatisticas.ts';
import { idAtual } from './jogos-unidos.ts';
import { GRUPOS } from '../jogos/registro.ts';
import { JOGOS_PONTOS, JOGOS_TEMPO, formatarPontos, fraseDosPontos, numerosDoJogo, tipoDoJogo } from './tipos-jogo.ts';

const reg = (r: Registro['r'], d = 60000): Registro => ({ t: Date.UTC(2026, 11, 20, 15), d, r });
const est = (e: Partial<EstatisticasJogo[string]>): EstatisticasJogo[string] => ({
  jogadas: 0, vitorias: 0, sequenciaAtual: 0, maiorSequencia: 0, melhorTempo: null, ...e,
});

describe('tipos de jogo', () => {
  it('todo id das listas existe no catálogo e nenhum está nas duas', () => {
    const ids = new Set(GRUPOS.flatMap((g) => g.jogos.map((j) => j.id)));
    for (const id of [...JOGOS_PONTOS, ...JOGOS_TEMPO]) expect(ids.has(idAtual(id)), id).toBe(true);
    for (const id of JOGOS_PONTOS) expect((JOGOS_TEMPO as readonly string[]).includes(id)).toBe(false);
    expect(tipoDoJogo('2048')).toBe('pontos');
    expect(tipoDoJogo('nonograma')).toBe('tempo');
    expect(tipoDoJogo('minas')).toBe('resultado');
    expect(tipoDoJogo('xadrez')).toBe('resultado');
  });

  it('resultado continua com vitórias, derrotas e empates', () => {
    const r = resumir([reg('v'), reg('d'), reg('d'), reg('e')]);
    const n = numerosDoJogo('minas', r, { f: est({ jogadas: 3, vitorias: 1, melhorTempo: 40000 }) });
    expect(n).toMatchObject({ tipo: 'resultado', partidas: 4, vitorias: 1, derrotas: 2, empates: 1, melhorTempo: 40000 });
  });

  it('pontos: só partidas e melhor pontuação, sem vitória nem derrota', () => {
    const r = resumir([reg('v'), reg('d'), reg('d')]);
    const n = numerosDoJogo('2048', r, { '4': est({ jogadas: 3, vitorias: 1, melhorPontuacao: 2400 }), '5': est({ jogadas: 1, melhorPontuacao: 5100 }) });
    expect(n).toMatchObject({ tipo: 'pontos', partidas: 4, vitorias: 0, derrotas: 0, melhorPontos: 5100, melhorTempo: null, semDetalhe: 1 });
  });

  it('tempo: só as concluídas contam, desistir não é derrota, e o melhor tempo é o menor', () => {
    // Paciência com 2 concluídas e 3 desistências (de antes da mudança, gravadas como derrota).
    const r = resumir([reg('v', 300000), reg('d'), reg('d'), reg('v', 200000), reg('d')]);
    const n = numerosDoJogo('paciencia', r, { u: est({ jogadas: 5, vitorias: 2, melhorTempo: 200000 }), t: est({ jogadas: 1, vitorias: 1, melhorTempo: 150000 }) });
    expect(n).toMatchObject({ tipo: 'tempo', partidas: 3, derrotas: 0, vitorias: 0, melhorTempo: 150000, semDetalhe: 1 });
  });

  it('formata pontos e frase do fim', () => {
    expect(fraseDosPontos('blocos', 1250)).toBe('Você fez 1.250 pontos');
    expect(fraseDosPontos('cobrinha', 1)).toBe('Você fez 1 ponto');
    expect(fraseDosPontos('milhao', 50)).toBe('Você ganhou R$ 50.000');
    expect(fraseDosPontos('milhao', 1000)).toBe('Você ganhou R$ 1 milhão');
    expect(fraseDosPontos('milhao', 0)).toBe('Você não ganhou nada');
    expect(fraseDosPontos('vinte-e-um', 120)).toBe('Você ficou com 120 fichas');
    expect(formatarPontos('2048', 5100)).toBe('5.100 pts');
  });
});
