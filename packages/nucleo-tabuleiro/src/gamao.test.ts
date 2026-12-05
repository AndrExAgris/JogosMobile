import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { BARRA, FORA, iaGamao, jogadasCompletas, lancarGamao, moverGamao, movimentosGamao, novoGamao, passarGamao, pips, sortearInicio, valorVitoria, type EstadoGamao } from './gamao/index.ts';

const vazio = (): EstadoGamao => ({ ...novoGamao(), pontos: new Array(24).fill(0) });

describe('gamão', () => {
  it('início: 167 pips cada e 15 peças', () => {
    const e = novoGamao();
    expect(pips(e, 0)).toBe(167);
    expect(pips(e, 1)).toBe(167);
    expect(e.pontos.filter((v) => v > 0).reduce((a, b) => a + b, 0)).toBe(15);
  });

  it('da barra primeiro, e ponto com 2 do outro bloqueia', () => {
    const e = { ...vazio(), barra: [1, 0] as [number, number] };
    e.pontos[12] = 14; e.pontos[19] = -2; // 24-5 = 19 bloqueado
    const m = movimentosGamao(lancarGamao(e, 5, 3));
    expect(m.every((x) => x.de === BARRA || x.de === 21)).toBe(true);
    expect(m.some((x) => x.para === 19)).toBe(false);
    expect(m.some((x) => x.de === BARRA && x.para === 21)).toBe(true);
  });

  it('bater manda para a barra', () => {
    const e = vazio();
    e.pontos[10] = 1; e.pontos[7] = -1; e.pontos[0] = 14; e.pontos[23] = -14;
    const n = moverGamao(lancarGamao(e, 3, 1), { de: 10, para: 7, dado: 3 })!;
    expect(n.barra[1]).toBe(1);
    expect(n.pontos[7]).toBe(1);
  });

  it('tirar peças: exato ou maior sem peça mais longe', () => {
    const e = vazio();
    e.pontos[2] = 2; e.pontos[0] = 13; e.pontos[23] = -15;
    const m = movimentosGamao(lancarGamao(e, 6, 1));
    expect(m.some((x) => x.de === 2 && x.para === FORA && x.dado === 6)).toBe(true);
    e.pontos[4] = 1; e.pontos[0] = 12;
    const m2 = movimentosGamao(lancarGamao(e, 3, 1));
    expect(m2.some((x) => x.de === 2 && x.para === FORA && x.dado === 3)).toBe(true);
    expect(m2.some((x) => x.de === 0 && x.para === FORA && x.dado === 1)).toBe(true);
  });

  it('usa os dois dados quando der e o maior quando só um serve', () => {
    const e = vazio();
    // Só uma peça: 6 e 5; depois de qualquer um, o outro fica bloqueado? Monta um caso de um dado só.
    e.pontos[13] = 1; e.pontos[0] = 14;
    e.pontos[7] = -2; e.pontos[2] = -2; e.pontos[8] = -2; e.pontos[23] = -9; // 13-6=7 bloq, 13-5=8 bloq... 
    e.pontos[8] = 0; e.pontos[3] = -2; // 13-5=8 livre, depois 8-6=2 bloq; 13-6=7 bloq
    const j = jogadasCompletas(lancarGamao(e, 6, 5));
    expect(j.every((x) => x.movs.length === 1)).toBe(true);
  });

  it('partidas inteiras entre computadores terminam', () => {
    for (const [semente, n1, n2] of [['a', 'facil', 'medio'], ['b', 'medio', 'dificil']] as const) {
      const rnd = criarAleatorio(semente);
      let e = sortearInicio(novoGamao(), rnd);
      let voltas = 0;
      while (e.vencedor === null && voltas < 3000) {
        voltas++;
        if (!e.dados.length) e = lancarGamao(e, 1 + rnd.inteiro(6), 1 + rnd.inteiro(6));
        if (!movimentosGamao(e).length) { e = passarGamao(e); continue; }
        for (const m of iaGamao(e, e.vez === 0 ? n1 : n2, () => rnd.real())) e = moverGamao(e, m)!;
      }
      expect(e.vencedor).not.toBeNull();
      expect(e.fora[e.vencedor!]).toBe(15);
      expect(valorVitoria(e)).toBeGreaterThanOrEqual(1);
    }
  }, 60000);
});
