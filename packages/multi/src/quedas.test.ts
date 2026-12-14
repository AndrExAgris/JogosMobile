import { describe, expect, it } from 'vitest';
import { montarSala, passoBot } from './bots.ts';
import type { Cliente } from './cliente.ts';
import { recusar, type JogoMulti } from './contrato.ts';
import { Host } from './host.ts';
import { quatroMulti } from './jogos/quatro.ts';
import { generalMulti } from './jogos/general.ts';
import { mentirosoMulti } from './jogos/mentiroso.ts';
import type { Canal } from './transporte.ts';
import { TEMPOS } from './tempos.ts';

type Interno = { canal: Canal | null; pararVida: (() => void) | null };
const canal = (c: Cliente) => (c as unknown as Interno).canal!;
/** Cliente some sem fechar a conexão (tela apagada, Wi-Fi caiu). */
const sumir = (c: Cliente) => { const i = c as unknown as Interno; i.pararVida?.(); i.canal = null; };

/** Contador para 2 a 4: cada ação soma 1; acaba em 30. Serve para ver qual estado o novo host adota. */
const contador: JogoMulti<{ n: number; vez: number; jogadores: number }, { mais: 1 }> = {
  id: 'contador', nome: 'Contador', versao: 1, min: 2, max: 4, turno: 'sequencial', opcoesPadrao: {},
  setup: (jogadores) => ({ n: 0, vez: 0, jogadores }),
  aplicarAcao: (e, j, a) => (e.vez !== j || a?.mais !== 1 ? recusar('Não é a sua vez.') : { estado: { ...e, n: e.n + 1, vez: (e.vez + 1) % e.jogadores } }),
  visao: (e) => e,
  vez: (e) => (e.n >= 30 ? [] : [e.vez]),
  fim: (e) => (e.n >= 30 ? { vencedores: [e.vez] } : null),
  jogadasValidas: (e, j) => (e.vez === j && e.n < 30 ? [{ mais: 1 }] : []),
};

function comecar(jogos: Record<string, JogoMulti<any, any, any, any>>, n: number, semente: string, jogo: string) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const s = montarSala(jogos, n, semente);
  s.clientes[0].escolher(jogo);
  s.clientes[0].iniciar();
  s.rede.esvaziar();
  return s;
}

describe('quedas e troca de host', () => {
  it('espera vencida: o host vê e escolhe esperar mais; removido numa partida de 2, acaba sem vencedor', () => {
    const { rede, relogio, host, clientes } = comecar({ quatro: quatroMulti }, 2, 'espera', 'quatro');
    const esvaziar = () => rede.esvaziar();
    sumir(clientes[1]);
    relogio.avancar(TEMPOS.desconectado + TEMPOS.vida * 2, esvaziar);
    expect(host.partidaAtual!.pausada).toBe(true);
    expect(clientes[0].saguao!.jogadores.find((j) => j.membro === clientes[1].membro)!.esperaVencida).toBeFalsy();
    relogio.avancar(TEMPOS.espera, esvaziar);
    expect(clientes[0].saguao!.jogadores.find((j) => j.membro === clientes[1].membro)!.esperaVencida).toBe(true);
    // Continuar esperando: zera e conta de novo.
    clientes[0].esperar(clientes[1].membro!);
    esvaziar();
    expect(clientes[0].saguao!.jogadores.find((j) => j.membro === clientes[1].membro)!.esperaVencida).toBeFalsy();
    relogio.avancar(TEMPOS.espera + 10, esvaziar);
    expect(clientes[0].saguao!.jogadores.find((j) => j.membro === clientes[1].membro)!.esperaVencida).toBe(true);
    // Remover: a partida acaba sem vencedor e ninguém pontua (14/12/2026).
    clientes[0].remover(clientes[1].membro!);
    esvaziar();
    expect(host.partidaAtual).toBeNull();
    const fim = clientes[0].ultimaPartida!;
    expect(fim.fim!.vencedores).toEqual([]);
    expect(fim.fim!.semVencedor).toBe(true);
    expect(fim.fim!.motivo).toMatch(/Bot 2 foi removido/);
    expect(clientes[0].placar.quatro?.[clientes[0].membro!] ?? 0).toBe(0);
  });

  it('quem sai no meio de uma partida de 2 perde por abandono', () => {
    const { rede, clientes } = comecar({ quatro: quatroMulti }, 2, 'saiu', 'quatro');
    clientes[1].sair();
    rede.esvaziar();
    expect(clientes[0].ultimaPartida!.fim!.motivo).toMatch(/saiu da partida/);
    expect(clientes[0].placar.quatro[clientes[0].membro!]).toBe(1);
  });

  it('com 3 ou mais, quem sai deixa a partida seguir sem ele (Mentiroso: perde os dados)', () => {
    const { rede, host, clientes, rnd } = comecar({ mentiroso: mentirosoMulti }, 4, 'mentiroso-sai', 'mentiroso');
    for (let i = 0; i < 5; i++) { passoBot(mentirosoMulti, clientes, rnd); rede.esvaziar(); }
    const saiu = clientes[2];
    const assento = host.partidaAtual!.assentos.indexOf(saiu.membro!);
    saiu.sair();
    rede.esvaziar();
    const p = host.partidaAtual!;
    expect(p).not.toBeNull();
    expect(p.assentos[assento]).toBe(-1);
    expect((p.estado as { dados: number[][] }).dados[assento]).toEqual([]);
    expect(clientes[0].partida!.assentos[assento]).toBe(-1);
    // Segue até o fim com os três que ficaram.
    const ficam = clientes.filter((c) => c !== saiu);
    for (let i = 0; i < 2000 && host.partidaAtual; i++) { passoBot(mentirosoMulti, ficam, rnd); rede.esvaziar(); }
    expect(host.partidaAtual).toBeNull();
    expect(clientes[0].ultimaPartida!.fim!.vencedores).not.toContain(assento);
  });

  it('com 3 ou mais, quem sai no General fica com os pontos e para de jogar', () => {
    const { rede, host, clientes, rnd } = comecar({ general: generalMulti }, 3, 'general-sai', 'general');
    for (let i = 0; i < 12; i++) { passoBot(generalMulti, clientes, rnd); rede.esvaziar(); }
    const saiu = clientes[1];
    const assento = host.partidaAtual!.assentos.indexOf(saiu.membro!);
    saiu.sair();
    rede.esvaziar();
    expect(host.partidaAtual!.assentos[assento]).toBe(-1);
    const ficam = clientes.filter((c) => c !== saiu);
    for (let i = 0; i < 3000 && host.partidaAtual; i++) { passoBot(generalMulti, ficam, rnd); rede.esvaziar(); }
    expect(host.partidaAtual).toBeNull();
    expect(clientes[0].ultimaPartida!.fim!.vencedores).not.toContain(assento);
  });

  it('com 3, se saem dois, o último que ficou ganha', () => {
    const { rede, clientes } = comecar({ mentiroso: mentirosoMulti }, 3, 'dois-saem', 'mentiroso');
    clientes[1].sair(); rede.esvaziar();
    clientes[2].sair(); rede.esvaziar();
    const fim = clientes[0].ultimaPartida!;
    expect(fim.fim!.vencedores).toEqual([fim.partida.assentos.indexOf(clientes[0].membro!)]);
  });

  it('host cai: o sucessor assume com a partida de onde parou, e o host antigo volta como jogador no mesmo assento', () => {
    const { rede, relogio, host, clientes, rnd, reconectar } = comecar({ quatro: quatroMulti }, 2, 'sucessao', 'quatro');
    const esvaziar = () => rede.esvaziar();
    relogio.avancar(TEMPOS.vida * 3, esvaziar); // mede latências e passa o ranking
    for (let i = 0; i < 6; i++) { passoBot(quatroMulti, clientes, rnd); esvaziar(); }
    const antes = structuredClone(host.partidaAtual!);
    const [velho, novo] = clientes;
    expect(novo.sucessor?.membro).toBe(novo.membro);
    const assentoVelho = antes.assentos.indexOf(velho.membro!);
    // O aparelho do host some com a sala (app fechado): canais caem e ninguém serve mais ali.
    host.fechar = () => {}; // sem aviso de "encerrada": foi queda, não saída
    canal(novo).fechar();
    canal(velho).fechar();
    rede.pararDeServir('10.0.0.1:8765');
    esvaziar();
    expect(novo.situacao).toBe('desconectado');
    // O sucessor cria a sala nova a partir do que sabia.
    const sucessor = new Host({ codigo: 'sala', jogos: { quatro: quatroMulti }, relogio, continuar: { snapshot: novo.paraSucessao()!, meuToken: novo.token! } });
    rede.servir('10.0.0.9:8765', (c) => sucessor.aceitar(c));
    const [a, b] = rede.parLocal();
    sucessor.aceitar(b, true);
    novo.conectar(a);
    esvaziar();
    expect(novo.souHost).toBe(true);
    expect(novo.mandato).toBe(2);
    expect(sucessor.partidaAtual!.pausada).toBe(true); // o outro ainda não voltou
    // O host antigo volta (app aberto de novo) e entra como jogador comum, no mesmo lugar.
    reconectar(velho, '10.0.0.9:8765');
    esvaziar();
    expect(velho.situacao).toBe('conectado');
    expect(velho.souHost).toBe(false);
    expect(velho.meuAssento).toBe(assentoVelho);
    expect(sucessor.partidaAtual!.pausada).toBe(false);
    expect(sucessor.partidaAtual!.estado).toEqual(antes.estado);
    expect(sucessor.partidaAtual!.versao).toBe(antes.versao);
    // E a partida segue até o fim.
    for (let i = 0; i < 100 && sucessor.partidaAtual; i++) { passoBot(quatroMulti, clientes, rnd); esvaziar(); }
    expect(sucessor.partidaAtual).toBeNull();
    expect(velho.ultimaPartida!.fim).not.toBeNull();
  });

  it('host antigo que volta à rede vê o mandato maior e sai do caminho', () => {
    const { rede, host, clientes } = comecar({ quatro: quatroMulti }, 2, 'mandato', 'quatro');
    let superado = false;
    (host as unknown as { aoSuperado: () => void }).aoSuperado = () => { superado = true; };
    // Um cliente que já conheceu o mandato 2 tenta o host velho.
    (clientes[1] as unknown as { mandato: number }).mandato = 2;
    canal(clientes[1]).fechar();
    rede.esvaziar();
    clientes[1].conectar(rede.conectar('10.0.0.1:8765')!);
    rede.esvaziar();
    expect(superado).toBe(true);
    expect(clientes[1].situacao).toBe('desconectado');
    expect(clientes[1].erro?.codigo).toBe('mandato');
  });

  it('o novo host adota o estado mais recente que algum aparelho tiver', () => {
    const { rede, relogio, host, clientes, rnd } = comecar({ contador }, 3, 'recente', 'contador');
    const esvaziar = () => rede.esvaziar();
    for (let i = 0; i < 5; i++) { passoBot(contador, clientes, rnd); esvaziar(); }
    const [h, a, b] = clientes;
    const velhoDeB = b.paraSucessao()!;
    for (let i = 0; i < 3; i++) { passoBot(contador, clientes, rnd); esvaziar(); }
    expect(host.partidaAtual!.versao).toBe(8);
    canal(a).fechar(); canal(b).fechar(); canal(h).fechar();
    rede.pararDeServir('10.0.0.1:8765');
    esvaziar();
    // B assume com um retrato atrasado (versão 5); A chega com a versão 8 e o host adota.
    const sucessor = new Host({ codigo: 'sala', jogos: { contador }, relogio, continuar: { snapshot: velhoDeB, meuToken: b.token! } });
    rede.servir('10.0.0.9:8765', (c) => sucessor.aceitar(c));
    (b as unknown as { partida: unknown }).partida = velhoDeB.partida; // B perdeu as últimas atualizações
    const [x, y] = rede.parLocal();
    sucessor.aceitar(y, true);
    b.conectar(x);
    esvaziar();
    expect(sucessor.partidaAtual!.versao).toBe(5);
    a.conectar(rede.conectar('10.0.0.9:8765')!);
    esvaziar();
    expect(sucessor.partidaAtual!.versao).toBe(8);
    expect(b.partida!.versao).toBe(8);
    h.conectar(rede.conectar('10.0.0.9:8765')!);
    esvaziar();
    expect(sucessor.partidaAtual!.pausada).toBe(false);
    for (let i = 0; i < 60 && sucessor.partidaAtual; i++) { passoBot(contador, clientes, rnd); esvaziar(); }
    expect(sucessor.partidaAtual).toBeNull();
    expect((h.ultimaPartida!.partida.estado as { n: number }).n).toBe(30);
  });
});

describe('entrada duplicada', () => {
  it('segunda conexão do mesmo aparelho antes das boas-vindas volta ao mesmo assento', async () => {
    const { Host } = await import('./host.ts');
    const { Cliente } = await import('./cliente.ts');
    const { RedeMemoria, RelogioFalso } = await import('./memoria.ts');
    const { quatroMulti } = await import('./jogos/quatro.ts');
    const rede = new RedeMemoria();
    const relogio = new RelogioFalso();
    let n = 0;
    const host = new Host({ codigo: 'sala', jogos: { quatro: quatroMulti }, relogio, aleatorio: () => `t${++n}` });
    rede.servir('h', (c) => host.aceitar(c, false));
    const dono = new Cliente({ codigo: 'sala', perfil: { apelido: 'Host', cor: 1 }, jogos: { quatro: quatroMulti }, relogio, aparelho: 'A' });
    const [a, b] = rede.parLocal();
    host.aceitar(b, true);
    dono.conectar(a);
    rede.esvaziar();
    // O que acontecia no app: entrar e, logo depois, uma reconexão, as duas antes das boas-vindas.
    const quem = new Cliente({ codigo: 'sala', perfil: { apelido: 'Ana', cor: 2 }, jogos: { quatro: quatroMulti }, relogio, aparelho: 'B' });
    quem.conectar(rede.conectar('h')!);
    quem.conectar(rede.conectar('h')!);
    rede.esvaziar();
    expect(quem.situacao).toBe('conectado');
    expect(dono.saguao?.jogadores.map((j) => j.perfil.apelido)).toEqual(['Host', 'Ana']);
    // Outro aparelho continua entrando normalmente.
    const bia = new Cliente({ codigo: 'sala', perfil: { apelido: 'Bia', cor: 3 }, jogos: { quatro: quatroMulti }, relogio, aparelho: 'C' });
    bia.conectar(rede.conectar('h')!);
    rede.esvaziar();
    expect(dono.saguao?.jogadores.length).toBe(3);
  });
});
