import { describe, expect, it } from 'vitest';
import { posicionar } from '@ja/nucleo-tabuleiro/naval';
import { partidaComBots } from './bots.ts';
import type { Cliente } from './cliente.ts';
import type { Host } from './host.ts';
import { frotaValida, navalMulti, trilhaMulti, xadrezMulti, type VisaoNaval } from './jogos/index.ts';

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
