import { describe, expect, it } from 'vitest';
import { jogarIA } from '@ja/nucleo-tabuleiro/ia';
import { montarSala } from './bots.ts';
import type { NivelComputador, QualquerJogo } from './contrato.ts';
import { quatroMulti } from './jogos/quatro.ts';
import { urMulti } from './jogos/ur.ts';
import { trucoMulti } from './jogos/truco.ts';
import { JOGOS_MULTI } from './jogos/index.ts';

const pensar = (jogo: string, estado: unknown, nivel: NivelComputador) => jogarIA(jogo, estado, nivel);

describe('vários jogadores num aparelho', () => {
  it('dois jogadores no aparelho do host jogam o Quatro em Linha inteiro', () => {
    const { rede, host, clientes } = montarSala({ quatro: quatroMulti }, 1, 'conv');
    const [c] = clientes;
    c.convidar({ apelido: 'Ana', cor: 3 });
    rede.esvaziar();
    expect(c.saguao!.jogadores).toHaveLength(2);
    expect(c.saguao!.jogadores[1]).toMatchObject({ dono: c.membro, conectado: true });
    c.escolher('quatro');
    c.iniciar();
    rede.esvaziar();
    expect(c.meusAssentos).toEqual([0, 1]);
    let lances = 0;
    while (host.partidaAtual) {
      // O aparelho sempre está na vez: joga pelo lugar de quem está na vez.
      expect(c.minhaVez).toBe(true);
      const validas = quatroMulti.jogadasValidas!(c.partida!.estado as never, c.meuAssento);
      expect(c.agir(validas[lances % validas.length])).toBeNull();
      rede.esvaziar();
      lances++;
    }
    expect(lances).toBeGreaterThan(6);
  });

  it('um aparelho não joga pelo lugar de outro aparelho', () => {
    const { rede, host, clientes } = montarSala({ quatro: quatroMulti }, 2, 'outro');
    const [a, b] = clientes;
    a.escolher('quatro');
    a.iniciar();
    rede.esvaziar();
    const daVez = a.minhaVez ? a : b, outro = daVez === a ? b : a;
    // O outro aparelho manda a ação dizendo ser o lugar da vez: o host recusa.
    (outro as unknown as { mandar(m: unknown): void }).mandar({ t: 'acao', id: 'x1', acao: { coluna: 3 }, assento: daVez.meuAssento });
    rede.esvaziar();
    expect(host.partidaAtual!.versao).toBe(0);
  });

  it('jogo com coisa escondida não começa com dois jogadores no mesmo aparelho', () => {
    const { rede, host, clientes } = montarSala({ truco: trucoMulti }, 1, 'oculto');
    const [c] = clientes;
    c.convidar({ apelido: 'Ana', cor: 3 });
    c.escolher('truco');
    c.iniciar();
    rede.esvaziar();
    expect(host.partidaAtual).toBeNull();
    expect(c.erro?.texto).toMatch(/próprio aparelho/);
    expect(c.situacao).toBe('conectado');
  });

  it('o jogador a mais sai junto quando o aparelho dele sai da sala', () => {
    const { rede, clientes } = montarSala({ quatro: quatroMulti }, 2, 'sair');
    const [a, b] = clientes;
    b.convidar({ apelido: 'Ana', cor: 3 });
    rede.esvaziar();
    expect(a.saguao!.jogadores).toHaveLength(3);
    b.sair();
    rede.esvaziar();
    expect(a.saguao!.jogadores).toHaveLength(1);
  });
});

describe('computador num lugar da sala', () => {
  const jogarContra = (jogo: QualquerJogo, semente: string, nivel: NivelComputador) => {
    const s = montarSala({ [jogo.id]: jogo }, 1, semente, undefined, pensar);
    const [c] = s.clientes;
    c.convidar({ apelido: 'Computador', cor: 5 }, nivel);
    s.rede.esvaziar();
    c.escolher(jogo.id);
    c.iniciar();
    s.rede.esvaziar();
    let passos = 0;
    while (s.host.partidaAtual && passos++ < 3000) {
      if (c.minhaVez && !c.temPendentes) {
        const validas = jogo.jogadasValidas!(c.partida!.estado, c.meuAssento);
        expect(c.agir(validas[0])).toBeNull();
      }
      s.rede.esvaziar();
      s.relogio.avancar(1000, () => s.rede.esvaziar());
    }
    return { ...s, c, passos };
  };

  it('Quatro em Linha: o computador joga sozinho e ganha de quem joga sempre na primeira coluna livre', () => {
    const { host, c, passos } = jogarContra(quatroMulti, 'pc4', 'dificil');
    expect(host.partidaAtual).toBeNull();
    expect(passos).toBeLessThan(3000);
    const pc = c.saguao!.jogadores.find((j) => j.computador)!;
    expect(pc.computador).toBe('dificil');
    expect(c.placar.quatro?.[pc.membro]).toBe(1);
  });

  it('Ur: o computador lança os dados e move as peças sozinho', () => {
    const { host, passos } = jogarContra(urMulti, 'pcur', 'medio');
    expect(host.partidaAtual).toBeNull();
    expect(passos).toBeLessThan(3000);
  });

  it('só o host põe o computador, e só quem tem computador', () => {
    const s = montarSala({ quatro: quatroMulti }, 2, 'pcsohost', undefined, pensar);
    s.clientes[1].convidar({ apelido: 'PC', cor: 5 }, 'facil');
    s.rede.esvaziar();
    expect(s.clientes[1].erro?.codigo).toBe('nao-host');
    expect(s.clientes[1].situacao).toBe('conectado');
    const t = montarSala({ quatro: quatroMulti }, 1, 'pcsem');
    t.clientes[0].convidar({ apelido: 'PC', cor: 5 }, 'facil');
    t.rede.esvaziar();
    expect(t.clientes[0].saguao!.jogadores).toHaveLength(1);
  });
});

describe('computador em todos os jogos que têm', () => {
  it.each(Object.values(JOGOS_MULTI).filter((j) => j.computador).map((j) => [j.id, j] as const))('%s: o computador joga na vez dele', (_id, jogo) => {
    const s = montarSala({ [jogo.id]: jogo }, 1, `todos-${jogo.id}`, undefined, pensar);
    const [c] = s.clientes;
    c.convidar({ apelido: 'Computador', cor: 5 }, 'facil');
    s.rede.esvaziar();
    c.escolher(jogo.id);
    c.iniciar();
    s.rede.esvaziar();
    const pc = s.host.partidaAtual!.assentos.findIndex((m) => m !== c.membro);
    let jogadasPc = 0;
    for (let passo = 0; passo < 200 && s.host.partidaAtual && jogadasPc < 4; passo++) {
      const p = s.host.partidaAtual;
      if (jogo.vez(p.estado).includes(pc)) {
        const antes = p.versao;
        s.relogio.avancar(1000, () => s.rede.esvaziar());
        if (s.host.partidaAtual !== p || p.versao > antes) jogadasPc++;
        continue;
      }
      expect(c.minhaVez).toBe(true);
      const validas = jogo.jogadasValidas!(c.partida!.estado, c.meuAssento);
      expect(c.agir(validas[0])).toBeNull();
      s.rede.esvaziar();
    }
    expect(jogadasPc).toBeGreaterThanOrEqual(s.host.partidaAtual ? 4 : 1);
  });
});
