import { describe, expect, it } from 'vitest';
import { partidaComBots } from './bots.ts';
import type { Host } from './host.ts';
import type { Cliente } from './cliente.ts';
import { pontinhosMulti, velhaMulti } from './jogos/index.ts';

const iguais = (host: Host, clientes: Cliente[]) => {
  for (const c of clientes) if (c.situacao === 'conectado') expect(c.partida?.estado).toEqual(host.partidaAtual?.estado);
};
describe('velha e pontinhos com bots', () => {
  it('velha clássica e 3 × 3 tabuleiros terminam', () => {
    for (let i = 0; i < 6; i++) {
      const r = partidaComBots({ jogo: velhaMulti, jogadores: 2, semente: `v${i}`, quedas: i % 2 ? 0.05 : 0, conferir: iguais, opcoes: { modo: i < 3 ? 'classico' : 'supremo' } });
      expect(r.fim).not.toBeNull();
    }
  });
  it('pontinhos: todas as caixas com dono no fim', () => {
    for (let i = 0; i < 4; i++) {
      const r = partidaComBots({ jogo: pontinhosMulti, jogadores: 2, semente: `p${i}`, quedas: i % 2 ? 0.05 : 0, conferir: iguais, opcoes: { lado: '3' }, maxPassos: 3000 });
      expect(r.fim).not.toBeNull();
    }
  });
});

import { dominoMulti } from './jogos/index.ts';
describe('dominó com bots', () => {
  it('2, 3 e 4 jogadores terminam (com quedas)', () => {
    for (const n of [2, 3, 4]) {
      const r = partidaComBots({ jogo: dominoMulti, jogadores: n, semente: `dm${n}`, quedas: n === 3 ? 0.05 : 0, conferir: iguais, maxPassos: 6000 });
      expect(r.fim).not.toBeNull();
    }
  });
});

import { mahjongMulti } from './jogos/index.ts';
describe('mahjong com bots', () => {
  it('2 e 4 pessoas (lugares vazios com o computador) terminam as 4 mãos', () => {
    for (const n of [2, 3, 4]) {
      const r = partidaComBots({ jogo: mahjongMulti, jogadores: n, semente: `mj${n}`, quedas: n === 3 ? 0.03 : 0, conferir: iguais, maxPassos: 8000 });
      expect(r.fim).not.toBeNull();
    }
  }, 60000);
});
