import { describe, expect, it } from 'vitest';
import { montarSala, passoBot } from './bots.ts';
import { mentirosoMulti } from './jogos/mentiroso.ts';
import { quatroMulti } from './jogos/quatro.ts';
import type { QualquerJogo } from './contrato.ts';

function comecar(jogos: Record<string, QualquerJogo>, n: number, semente: string, jogo: string) {
  const s = montarSala(jogos, n, semente);
  s.clientes[0].escolher(jogo);
  s.clientes[0].iniciar();
  s.rede.esvaziar();
  return s;
}

describe('desistir e propor empate', () => {
  it('desistir numa partida de 2: o outro vence, conta no placar e entra no histórico', () => {
    const { rede, clientes } = comecar({ quatro: quatroMulti }, 2, 'desiste', 'quatro');
    clientes[1].desistir();
    rede.esvaziar();
    const fim = clientes[0].ultimaPartida!;
    expect(fim.fim!.vencedores).toEqual([fim.partida.assentos.indexOf(clientes[0].membro!)]);
    expect(fim.fim!.motivo).toMatch(/desistiu/);
    expect(clientes[1].placar.quatro[clientes[0].membro!]).toBe(1);
    const h = clientes[1].saguao!.historico!;
    expect(h).toHaveLength(1);
    expect(h[0].vencedores).toEqual([clientes[0].membro]);
    // Quem desistiu continua na sala.
    expect(clientes[1].situacao).toBe('conectado');
    expect(clientes[0].saguao!.jogadores).toHaveLength(2);
  });

  it('desistir com 3 ou mais: sai da partida e ela segue', () => {
    const { rede, host, clientes } = comecar({ mentiroso: mentirosoMulti }, 3, 'desiste3', 'mentiroso');
    const assento = host.partidaAtual!.assentos.indexOf(clientes[2].membro!);
    clientes[2].desistir();
    rede.esvaziar();
    expect(host.partidaAtual!.assentos[assento]).toBe(-1);
    expect(clientes[2].meuAssento).toBe(-1);
  });

  it('empate aceito: acaba sem vitória para ninguém', () => {
    const { rede, clientes } = comecar({ quatro: quatroMulti }, 2, 'empate', 'quatro');
    clientes[0].proporEmpate();
    rede.esvaziar();
    expect(clientes[1].partida!.empate).toMatchObject({ aceitos: [clientes[1].partida!.assentos.indexOf(clientes[0].membro!)] });
    clientes[1].responderEmpate(true);
    rede.esvaziar();
    const fim = clientes[0].ultimaPartida!;
    expect(fim.fim).toMatchObject({ vencedores: [], empate: true });
    expect(Object.values(clientes[0].placar.quatro ?? {}).reduce((a, b) => a + b, 0)).toBe(0);
    expect(clientes[0].saguao!.historico![0].empate).toBe(true);
  });

  it('empate recusado: a partida segue, e só dá para propor de novo alguns lances depois', () => {
    const { rede, host, clientes, rnd } = comecar({ quatro: quatroMulti }, 2, 'recusa', 'quatro');
    clientes[0].proporEmpate();
    rede.esvaziar();
    clientes[1].responderEmpate(false);
    rede.esvaziar();
    expect(host.partidaAtual).not.toBeNull();
    expect(clientes[0].partida!.empate).toBeNull();
    clientes[0].proporEmpate();
    rede.esvaziar();
    expect(clientes[0].partida!.empate).toBeNull();
    expect(clientes[0].erro?.texto).toMatch(/recusado/);
    for (let i = 0; i < 2; i++) { passoBot(quatroMulti, clientes, rnd); rede.esvaziar(); }
    clientes[0].proporEmpate();
    rede.esvaziar();
    expect(clientes[1].partida!.empate).not.toBeNull();
  });

  it('com 3, o empate só sai quando todos aceitam', () => {
    const { rede, host, clientes } = comecar({ mentiroso: mentirosoMulti }, 3, 'empate3', 'mentiroso');
    clientes[0].proporEmpate(); rede.esvaziar();
    clientes[1].responderEmpate(true); rede.esvaziar();
    expect(host.partidaAtual).not.toBeNull();
    clientes[2].responderEmpate(true); rede.esvaziar();
    expect(host.partidaAtual).toBeNull();
    expect(clientes[2].ultimaPartida!.fim!.empate).toBe(true);
  });
});
