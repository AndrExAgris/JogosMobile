import { beforeEach, describe, expect, it, vi } from 'vitest';

// Banco em memória no lugar do IndexedDB.
const banco = new Map<string, unknown>();
vi.mock('./armazenamento.ts', () => ({
  ler: async (loja: string, chave: string) => structuredClone(banco.get(`${loja}/${chave}`)),
  gravar: async (loja: string, chave: string, valor: unknown) => { await new Promise((r) => setTimeout(r, 1)); banco.set(`${loja}/${chave}`, structuredClone(valor)); },
}));

const { duracaoMedia, sequenciaAtual, formatarDuracao, formatarTempo, juntarTotais, lerEstatisticas, lerHistorico, registrarHistorico, registrarPartida, resumir } = await import('./estatisticas.ts');

beforeEach(() => banco.clear());

describe('registrarPartida', () => {
  it('conta partidas, vitórias e sequências', async () => {
    await registrarPartida('minas', 'facil', true, 5000, 'Fácil');
    await registrarPartida('minas', 'facil', true, 4000);
    await registrarPartida('minas', 'facil', false, 3000);
    await registrarPartida('minas', 'facil', true, 6000);
    const e = (await lerEstatisticas('minas')).facil;
    expect(e).toMatchObject({ jogadas: 4, vitorias: 3, sequenciaAtual: 1, maiorSequencia: 2, melhorTempo: 4000, nome: 'Fácil' });
  });

  it('recorde de tempo só a partir da segunda vitória, e só se for mais rápido', async () => {
    expect(await registrarPartida('sudoku', 'medio', true, 9000)).toBe(false);
    expect(await registrarPartida('sudoku', 'medio', true, 8000)).toBe(true);
    expect(await registrarPartida('sudoku', 'medio', true, 8500)).toBe(false);
    // Derrota não mexe no melhor tempo; tempo 0 (jogo sem relógio) também não.
    expect(await registrarPartida('sudoku', 'medio', false, 100)).toBe(false);
    expect(await registrarPartida('sudoku', 'medio', true, 0)).toBe(false);
    expect((await lerEstatisticas('sudoku')).medio.melhorTempo).toBe(8000);
  });

  it('nos jogos com pontos, o recorde é de pontuação', async () => {
    expect(await registrarPartida('2048', 'classico', false, 0, undefined, 500)).toBe(false);
    expect(await registrarPartida('2048', 'classico', false, 0, undefined, 300)).toBe(false);
    expect(await registrarPartida('2048', 'classico', false, 0, undefined, 900)).toBe(true);
    expect((await lerEstatisticas('2048')).classico.melhorPontuacao).toBe(900);
  });

  it('fins seguidos, sem esperar um pelo outro, não perdem contagem', async () => {
    await Promise.all(Array.from({ length: 5 }, (_, i) => registrarPartida('rush', 'facil', true, 1000 + i)));
    expect((await lerEstatisticas('rush')).facil.jogadas).toBe(5);
  });
});

describe('histórico', () => {
  it('sequência atual e duração média', () => {
    const h = (['v', 'd', 'v', 'v'] as const).map((r, i) => ({ t: i, d: i * 1000, r }));
    expect(sequenciaAtual(h)).toBe(2);
    expect(sequenciaAtual(h.slice(0, 2))).toBe(0);
    expect(duracaoMedia(h)).toBe(2000);
    expect(duracaoMedia(h, true)).toBe(2500);
    expect(duracaoMedia([])).toBeNull();
  });

  it('guarda uma linha por partida, em fila', async () => {
    await Promise.all([registrarHistorico('velha', 'vitoria', 1000), registrarHistorico('velha', 'derrota', 2000), registrarHistorico('velha', 'empate', 3000)]);
    expect((await lerHistorico('velha')).map((r) => r.r)).toEqual(['v', 'd', 'e']);
  });

  it('resumo por resultado, hora e dia em que a partida começou', () => {
    const domingo15h = new Date(2026, 11, 20, 15, 30).getTime();
    const r = resumir([
      { t: domingo15h, d: 10 * 60_000, r: 'v' },
      { t: domingo15h + 3_600_000, d: 60_000, r: 'd' },
    ]);
    expect(r).toMatchObject({ partidas: 2, vitorias: 1, derrotas: 1, empates: 0, tempoTotal: 11 * 60_000, ultima: domingo15h + 3_600_000 });
    expect(r.porHora[15]).toBe(1); // a primeira começou às 15h20
    expect(r.porHora[16]).toBe(1);
    expect(r.porDia[0]).toBe(2);
  });

  it('totais juntam as partidas de antes do histórico detalhado', () => {
    const r = resumir([{ t: 1, d: 0, r: 'v' }]);
    const t = juntarTotais(r, { facil: { jogadas: 4, vitorias: 3, sequenciaAtual: 0, maiorSequencia: 0, melhorTempo: null } });
    expect(t).toEqual({ partidas: 4, vitorias: 3, semDetalhe: 3 });
  });
});

describe('formatos', () => {
  it('tempo de partida e duração longa', () => {
    expect(formatarTempo(65_000)).toBe('1:05');
    expect(formatarTempo(3_725_000)).toBe('1:02:05');
    expect(formatarDuracao(40_000)).toBe('40 s');
    expect(formatarDuracao(12 * 60_000)).toBe('12 min');
    expect(formatarDuracao(3 * 3_600_000 + 5 * 60_000)).toBe('3 h 05 min');
  });
});

describe('jogos unidos', () => {
  it('Capitais e Bandeiras soma os dois jogos antigos, sem mexer no que estava guardado', async () => {
    const { lerEstatisticasDoJogo, lerHistoricoDoJogo } = await import('./estatisticas.ts');
    await registrarPartida('capitais', 'todos', true, 1000, 'O mundo todo', 7);
    await registrarPartida('descobre-bandeiras', 'todos', true, 1000, 'O mundo todo', 9);
    await registrarPartida('descobre-bandeiras', 'todos', true, 1000, 'O mundo todo', 4);
    await registrarHistorico('descobre-bandeiras', 'vitoria', 10);
    await registrarHistorico('capitais', 'vitoria', 20);
    const e = await lerEstatisticasDoJogo('capitais');
    expect(Object.values(e).map((x) => [x.nome, x.jogadas, x.melhorPontuacao])).toEqual([['Capitais: O mundo todo', 1, 7], ['Bandeiras: O mundo todo', 2, 9]]);
    const h = await lerHistoricoDoJogo('capitais');
    expect(h).toHaveLength(2);
    expect(h[0].t).toBeLessThanOrEqual(h[1].t);
    expect((await lerEstatisticas('descobre-bandeiras')).todos.jogadas).toBe(2);
  });

  it('favoritos e recentes antigos passam para o jogo de hoje, sem repetir', async () => {
    const { atualizarIds } = await import('./jogos-unidos.ts');
    expect(atualizarIds(['minas', 'descobre-bandeiras', 'capitais', 'go'])).toEqual(['minas', 'capitais', 'go']);
  });
});
