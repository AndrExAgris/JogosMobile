import { describe, expect, it } from 'vitest';
import txt from '../../../data/xadrez/problemas.txt?raw';
import { emXeque, novoXadrez } from './xadrez/index.ts';
import { FAIXAS, acharLance, avancar, corDoProblema, doNivel, iniciar, lerFen, lerProblemas, resolvido, textoLance, tentar, vezDoAdversario, type Problema } from './problemas/index.ts';

const banco = lerProblemas(txt);
const MATE1: Problema = { id: '0000H', fen: 'r4rk1/pp3ppp/8/2bqp2b/3N4/P2Bn2P/1PPN1P2/R1BQ1RK1 w - - 1 15', lances: ['d1h5', 'd5g2'], nota: 916 };

describe('problemas de xadrez', () => {
  it('lê a posição em FEN', () => {
    const e = lerFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(e.casas).toEqual(novoXadrez().casas);
    expect(e.vez).toBe('b');
    expect(lerFen('8/8/8/3pP3/8/8/8/K6k w - d6 0 1').enPassant).toBe(19);
    expect(() => lerFen('8/8 w - - 0 1')).toThrow();
  });

  it('o adversário começa, a solução avança e o erro não muda nada', () => {
    let e = iniciar(MATE1);
    expect(corDoProblema(MATE1)).toBe('p');
    expect(vezDoAdversario(MATE1, e)).toBe(true);
    e = avancar(MATE1, e);
    expect(vezDoAdversario(MATE1, e)).toBe(false);
    expect(tentar(MATE1, e, acharLance(e.tabuleiro, 'd5d4')!)).toBeNull();
    const fim = tentar(MATE1, e, acharLance(e.tabuleiro, 'd5g2')!)!;
    expect(resolvido(MATE1, fim)).toBe(true);
    expect(fim.tabuleiro.fim).toMatchObject({ tipo: 'mate', vencedor: 'p' });
  });

  it('outro mate também resolve, e promoção pede a peça certa', () => {
    // Duas damas dão mate: a lista só traz um dos lances.
    const p: Problema = { id: 't', fen: '7k/8/8/8/8/8/PQ6/KQ6 b - - 0 1', lances: ['h8g8', 'b2g7'], nota: 800 };
    const e = avancar(p, iniciar(p));
    const outros = ['b1h7', 'b2b8', 'b1b8'].map((t) => acharLance(e.tabuleiro, t)).filter((l) => l !== undefined);
    const mates = outros.map((l) => tentar(p, e, l)).filter((x) => x?.tabuleiro.fim?.tipo === 'mate');
    for (const m of mates) expect(resolvido(p, m!)).toBe(true);
    const pr = lerFen('8/P7/8/8/8/8/8/K6k w - - 0 1');
    expect(textoLance(acharLance(pr, 'a7a8q')!)).toBe('a7a8q');
    expect(acharLance(pr, 'a7a8')).toBeUndefined();
  });

  it('banco: milhares de problemas, sem repetir, e toda sequência é legal até o fim', () => {
    expect(new Set(banco.map((p) => p.id)).size).toBe(banco.length);
    for (const nivel of ['facil', 'medio', 'dificil'] as const) {
      expect(doNivel(banco, nivel).length).toBeGreaterThan(1200);
      for (const p of doNivel(banco, nivel)) expect(p.nota >= FAIXAS[nivel][0] && p.nota < FAIXAS[nivel][1]).toBe(true);
    }
    for (const p of banco) {
      let e = iniciar(p);
      // Quem não está na vez nunca pode estar em xeque numa posição de verdade.
      expect(emXeque(e.tabuleiro, e.tabuleiro.vez === 'b' ? 'p' : 'b')).toBe(false);
      expect(p.lances.length % 2, p.id).toBe(0);
      while (!resolvido(p, e)) { const n = avancar(p, e); expect(n, p.id).not.toBe(e); e = n; }
    }
  }, 60_000);
});
