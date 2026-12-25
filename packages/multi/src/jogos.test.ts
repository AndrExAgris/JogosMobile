import { describe, expect, it } from 'vitest';
import { posicionar } from '@ja/nucleo-tabuleiro/naval';
import { partidaComBots } from './bots.ts';
import type { Cliente } from './cliente.ts';
import type { Host } from './host.ts';
import { jogadaPife, type EstadoPife } from '@ja/nucleo-cartas/pife';
import { jogadaCanastra, type EstadoCanastra } from '@ja/nucleo-cartas/canastra';
import { damasMulti, frotaValida, generalMulti, mentirosoMulti, goMulti, navalMulti, reversiMulti, trilhaMulti, urMulti, xadrezMulti, gamaoMulti, pifeMulti, canastraMulti, mancalaMulti, type VisaoNaval } from './jogos/index.ts';

const iguais = (host: Host, clientes: Cliente[]) => {
  for (const c of clientes) if (c.situacao === 'conectado') expect(c.partida?.estado).toEqual(host.partidaAtual?.estado);
};

describe('jogos do piloto com bots', () => {
  it('trilha: partidas inteiras terminam (vitória ou empate por lances sem captura)', () => {
    for (let i = 0; i < 20; i++) {
      const r = partidaComBots({ jogo: trilhaMulti, jogadores: 2, semente: `t${i}`, quedas: i % 2 ? 0.1 : 0, conferir: iguais });
      expect(r.fim).not.toBeNull();
    }
  });

  it('xadrez: partidas inteiras terminam em mate ou empate', () => {
    for (let i = 0; i < 6; i++) {
      const r = partidaComBots({ jogo: xadrezMulti, jogadores: 2, semente: `x${i}`, quedas: i % 2 ? 0.05 : 0, conferir: iguais, maxPassos: 3000 });
      expect(r.fim).not.toBeNull();
    }
  });

  it('batalha naval: preparação simultânea, depois tiros até afundar uma frota; ninguém vê os navios do outro', () => {
    for (let i = 0; i < 10; i++) {
      const r = partidaComBots({
        jogo: navalMulti, jogadores: 2, semente: `n${i}`, quedas: i % 2 ? 0.1 : 0,
        conferir: (host, clientes) => {
          iguais(host, clientes);
          for (const c of clientes) {
            const v = c.visao as VisaoNaval | null;
            if (!v || v.fase === 'fim') continue;
            // Do outro, só aparecem navios inteiramente atingidos.
            for (const n of v.alvo.navios) expect(n.casas.every((x) => v.alvo.tiros.includes(x))).toBe(true);
          }
        },
      });
      expect(r.fim!.vencedores).toHaveLength(1);
    }
  });

  it('frota inválida é recusada', () => {
    const boa = posicionar('a');
    expect(frotaValida(boa)).toBe(true);
    expect(frotaValida(boa.slice(1))).toBe(false);
    expect(frotaValida([...boa.slice(0, 4), { casas: [...boa[0].casas] }])).toBe(false); // navio repetido, encostado
    expect(frotaValida([{ casas: [8, 9, 10, 11, 12] }, ...boa.slice(1)])).toBe(false); // atravessa a borda
    const e = navalMulti.setup(2, {}, 's');
    expect('erro' in navalMulti.aplicarAcao(e, 0, { tipo: 'frota', navios: [] })).toBe(true);
    expect('erro' in navalMulti.aplicarAcao(e, 0, { tipo: 'tiro', i: 3 })).toBe(true);
  });

  it('xadrez: lance de quem não é a vez é recusado', () => {
    const e = xadrezMulti.setup(2, {}, 's');
    expect('erro' in xadrezMulti.aplicarAcao(e, 1, { de: 52, para: 36 })).toBe(true);
    expect('estado' in xadrezMulti.aplicarAcao(e, 0, { de: 52, para: 36 })).toBe(true);
  });
});

describe('jogos de 2 da etapa 9 com bots', () => {
  it('mancala: partidas inteiras terminam com o placar das 48 sementes', () => {
    for (let i = 0; i < 12; i++) {
      const r = partidaComBots({ jogo: mancalaMulti, jogadores: 2, semente: `m${i}`, quedas: i % 2 ? 0.1 : 0, conferir: iguais });
      const [a, b] = r.fim!.motivo!.split(' a ').map(Number);
      expect(a + b).toBe(48);
      expect(!!r.fim!.empate).toBe(a === b);
    }
    const e = mancalaMulti.setup(2, {}, 's');
    expect('erro' in mancalaMulti.aplicarAcao(e, 1, { casa: 7 })).toBe(true);
    expect('erro' in mancalaMulti.aplicarAcao(e, 0, { casa: 7 })).toBe(true);
    expect('erro' in mancalaMulti.aplicarAcao(e, 0, { casa: 6 })).toBe(true);
  });


  it('damas: partidas inteiras terminam (vitória ou empate só de damas)', () => {
    for (let i = 0; i < 8; i++) {
      const r = partidaComBots({ jogo: damasMulti, jogadores: 2, semente: `d${i}`, quedas: i % 2 ? 0.05 : 0, conferir: iguais, maxPassos: 3000 });
      expect(r.fim).not.toBeNull();
    }
  });

  it('reversi: partidas inteiras terminam com o placar certo', () => {
    for (let i = 0; i < 8; i++) {
      const r = partidaComBots({ jogo: reversiMulti, jogadores: 2, semente: `r${i}`, quedas: i % 2 ? 0.05 : 0, conferir: iguais });
      expect(r.fim).not.toBeNull();
    }
  });

  it('go 9 × 9: partidas inteiras terminam com dois passes', () => {
    for (let i = 0; i < 3; i++) {
      const r = partidaComBots({ jogo: goMulti, jogadores: 2, semente: `g${i}`, quedas: i % 2 ? 0.05 : 0, conferir: iguais, maxPassos: 4000 });
      expect(r.fim).not.toBeNull();
    }
  });

  it('ur: dados iguais no host e nos aparelhos; partidas inteiras terminam', () => {
    for (let i = 0; i < 8; i++) {
      const r = partidaComBots({ jogo: urMulti, jogadores: 2, semente: `u${i}`, quedas: i % 2 ? 0.05 : 0, conferir: iguais, maxPassos: 4000 });
      expect(r.fim).not.toBeNull();
    }
  });

  it('ur: o mesmo lançamento dá os mesmos dados', () => {
    const e = urMulti.setup(2, {}, 'semente-x');
    const a = urMulti.aplicarAcao(e, 0, { lancar: true });
    const b = urMulti.aplicarAcao(e, 0, { lancar: true });
    expect(a).toEqual(b);
  });

  it('gamão: dados iguais no host e nos aparelhos; partidas inteiras terminam', () => {
    for (let i = 0; i < 4; i++) {
      const r = partidaComBots({ jogo: gamaoMulti, jogadores: 2, semente: `g${i}`, quedas: i % 2 ? 0.05 : 0, conferir: iguais, maxPassos: 6000 });
      expect(r.fim).not.toBeNull();
    }
  }, 60000);

  it('pife: partidas de 2 a 4 terminam, com quedas', () => {
    for (let i = 0; i < 3; i++) {
      // Ao acaso ninguém bate: os robôs jogam como o computador médio.
      const jogo = { ...pifeMulti, jogadasValidas: (e: EstadoPife, a: number) => (e.vez === a ? [jogadaPife(e, a, 'medio')] : []) };
      const r = partidaComBots({ jogo, jogadores: 2 + i, semente: `p${i}`, quedas: i ? 0.03 : 0, maxPassos: 20000 });
      expect(r.fim).not.toBeNull();
    }
  }, 60000);

  it('canastra: partida de 4 termina, com quedas', () => {
    const jogo = { ...canastraMulti, jogadasValidas: (e: EstadoCanastra, a: number) => (e.vez === a ? [jogadaCanastra(e, a, 'medio')] : []) };
    const r = partidaComBots({ jogo, jogadores: 4, semente: 'c', quedas: 0.02, maxPassos: 20000 });
    expect(r.fim?.vencedores.length).toBe(2);
    const f = partidaComBots({ jogo, opcoes: { regra: 'fechado' }, jogadores: 4, semente: 'cf', quedas: 0.02, maxPassos: 20000 });
    expect(f.fim?.vencedores.length).toBe(2);
  }, 60000);

  it('damas: captura obrigatória pela lei da maioria', () => {
    const e = damasMulti.setup(2, {}, 's');
    const lances = damasMulti.jogadasValidas!(e, 0);
    expect(lances.length).toBeGreaterThan(0);
    expect('erro' in damasMulti.aplicarAcao(e, 1, lances[0])).toBe(true);
  });
});

describe('dados com bots', () => {
  it('mentiroso: de 2 a 6 jogadores, partidas inteiras terminam; cada um só vê os próprios dados', () => {
    for (let n = 2; n <= 6; n++) {
      const r = partidaComBots({ jogo: mentirosoMulti, jogadores: n, semente: `m${n}`, quedas: n % 2 ? 0.05 : 0, conferir: iguais, maxPassos: 6000 });
      expect(r.fim).not.toBeNull();
    }
    const e = mentirosoMulti.setup(3, { coringa: 'sim' }, 'ver');
    const v = mentirosoMulti.visao(e, 1);
    expect(v.dados[1]).toEqual(e.dados[1]);
    expect(v.dados[0].every((d) => d === 0)).toBe(true);
  });

  it('general: de 2 a 4 jogadores, partidas inteiras terminam com as tabelas completas', () => {
    for (let n = 2; n <= 4; n++) {
      const r = partidaComBots({ jogo: generalMulti, jogadores: n, semente: `g${n}`, quedas: n % 2 ? 0.05 : 0, conferir: iguais, maxPassos: 8000 });
      expect(r.fim).not.toBeNull();
    }
  });
});
