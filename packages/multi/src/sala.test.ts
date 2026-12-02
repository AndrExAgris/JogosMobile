import { describe, expect, it } from 'vitest';
import { partidaComBots, montarSala } from './bots.ts';
import { Cliente } from './cliente.ts';
import { recusar, type JogoMulti } from './contrato.ts';
import { quatroMulti } from './jogos/quatro.ts';
import { Host } from './host.ts';
import { RedeMemoria, RelogioFalso } from './memoria.ts';
import { PROTOCOLO, codificar } from './mensagens.ts';
import { TEMPOS } from './tempos.ts';

/** Jogo simultâneo de teste: cada um escolhe um número escondido; soma par, vence o assento 0; ímpar, o 1. */
interface EstadoPar { escolhas: (number | null)[]; revelado: boolean }
const parOuImpar: JogoMulti<EstadoPar, { n: number }, Record<string, string>, { minha: number | null; outras: (number | boolean | null)[]; revelado: boolean }> = {
  id: 'par', nome: 'Par ou ímpar', versao: 1, min: 2, max: 2, turno: 'simultaneo', opcoesPadrao: {},
  setup: (n) => ({ escolhas: new Array(n).fill(null), revelado: false }),
  aplicarAcao(e, j, a) {
    if (j === -1) return { estado: { ...e, escolhas: e.escolhas.map((x) => x ?? 0), revelado: true } };
    if (e.revelado || e.escolhas[j] !== null) return recusar('Você já escolheu.');
    if (!Number.isInteger(a?.n) || a.n < 0 || a.n > 5) return recusar('De 0 a 5.');
    const escolhas = e.escolhas.slice();
    escolhas[j] = a.n;
    return { estado: { escolhas, revelado: escolhas.every((x) => x !== null) } };
  },
  // Antes de revelar, cada um só sabe se o outro já escolheu.
  visao: (e, j) => ({ minha: e.escolhas[j], outras: e.escolhas.map((x, k) => (k === j ? null : e.revelado ? x : x !== null)), revelado: e.revelado }),
  vez: (e) => (e.revelado ? [] : e.escolhas.flatMap((x, k) => (x === null ? [k] : []))),
  fim: (e) => (!e.revelado ? null : { vencedores: [(e.escolhas[0]! + e.escolhas[1]!) % 2] }),
  jogadasValidas: (e, j) => (e.revelado || e.escolhas[j] !== null ? [] : [0, 1, 2, 3, 4, 5].map((n) => ({ n }))),
  prazo: (e) => (e.revelado ? null : { ms: 30000, acao: { n: 0 } }),
};

const iguais = (host: Host, clientes: Cliente[]) => {
  const p = host.partidaAtual;
  for (const c of clientes) {
    if (c.situacao !== 'conectado') continue;
    expect(c.partida?.versao).toBe(p?.versao);
    expect(c.partida?.estado).toEqual(p?.estado);
  }
};

describe('sala em memória', () => {
  it('quatro em linha: 50 partidas inteiras entre bots, todos com o estado do host', () => {
    const vitorias = [0, 0, 0];
    for (let i = 0; i < 50; i++) {
      const r = partidaComBots({ jogo: quatroMulti, jogadores: 2, semente: `q${i}`, conferir: iguais });
      expect(r.fim).not.toBeNull();
      if (r.fim!.empate) vitorias[2]++; else vitorias[r.fim!.vencedores[0]]++;
      // Placar da sala conta a vitória para o membro certo.
      const placar = r.clientes[1].placar.quatro ?? {};
      expect(Object.values(placar).reduce((a, b) => a + b, 0)).toBe(r.fim!.empate ? 0 : 1);
    }
    expect(vitorias[0] + vitorias[1]).toBeGreaterThan(40);
  });

  it('quedas de clientes em momentos aleatórios: a partida retoma igual', () => {
    let quedas = 0;
    for (let i = 0; i < 30; i++) {
      const r = partidaComBots({ jogo: quatroMulti, jogadores: 2, semente: `queda${i}`, quedas: 0.3, conferir: iguais });
      expect(r.fim).not.toBeNull();
      quedas += r.quedas;
    }
    expect(quedas).toBeGreaterThan(50);
  });

  it('ação reenviada depois da queda não é aplicada duas vezes', () => {
    const { rede, host, clientes, reconectar } = montarSala({ quatro: quatroMulti }, 2, 'dup');
    clientes[0].escolher('quatro');
    clientes[0].iniciar();
    rede.esvaziar();
    const p = host.partidaAtual!;
    const vez = clientes.find((c) => c.minhaVez)!;
    const outro = clientes.find((c) => c !== vez)!;
    if (vez === clientes[0]) {
      vez.agir({ coluna: 3 });
      rede.esvaziar();
    }
    // Agora quem joga é um cliente de rede: manda a ação e cai antes de receber a confirmação.
    const c = clientes[1].minhaVez ? clientes[1] : null;
    expect(c).not.toBeNull();
    c!.agir({ coluna: 2 });
    const versao = host.partidaAtual!.versao;
    rede.passo(); // o host aplica e põe a resposta na fila...
    expect(host.partidaAtual!.versao).toBe(versao + 1);
    expect(c!.temPendentes).toBe(true);
    (c as unknown as { canal: { fechar(): void } }).canal.fechar();
    rede.esvaziar();
    reconectar(c!);
    rede.esvaziar();
    expect(host.partidaAtual!.versao).toBe(versao + 1);
    expect(c!.temPendentes).toBe(false);
    expect(c!.partida!.estado).toEqual(host.partidaAtual!.estado);
    expect(p.semente).toBe(host.partidaAtual!.semente);
    void outro;
  });

  it('ação mandada e perdida na queda é reenviada e entra uma vez só', () => {
    const { rede, host, clientes, reconectar } = montarSala({ quatro: quatroMulti }, 2, 'perdida');
    clientes[0].escolher('quatro');
    clientes[0].iniciar();
    rede.esvaziar();
    if (clientes[0].minhaVez) { clientes[0].agir({ coluna: 0 }); rede.esvaziar(); }
    const c = clientes[1];
    const versao = host.partidaAtual!.versao;
    // A ação fica pendente e o canal cai antes de ela chegar.
    const canal = (c as unknown as { canal: { fechar(): void } }).canal;
    canal.fechar();
    expect(c.agir({ coluna: 4 })).toBeNull();
    rede.esvaziar();
    expect(host.partidaAtual!.versao).toBe(versao);
    expect(c.temPendentes).toBe(true);
    reconectar(c);
    rede.esvaziar();
    expect(host.partidaAtual!.versao).toBe(versao + 1);
    expect(c.temPendentes).toBe(false);
  });

  it('jogo simultâneo: cada um vê só a própria escolha até revelar', () => {
    const r = partidaComBots({
      jogo: parOuImpar, jogadores: 2, semente: 'par',
      conferir: (_, clientes) => {
        for (const c of clientes) {
          const v = c.visao as ReturnType<typeof parOuImpar.visao> | null;
          if (v && !v.revelado) for (const o of v.outras) expect(typeof o === 'number').toBe(false);
        }
      },
    });
    expect(r.fim!.vencedores).toHaveLength(1);
  });

  it('prazo: o host é o relógio, pausa quando alguém cai e aplica a ação do fim do tempo', () => {
    const { rede, relogio, host, clientes } = montarSala({ par: parOuImpar }, 2, 'prazo');
    const esvaziar = () => rede.esvaziar();
    clientes[0].escolher('par');
    clientes[0].iniciar();
    esvaziar();
    expect(clientes[1].partida!.restanteMs).toBe(30000);
    clientes[1].agir({ n: 3 });
    esvaziar();
    // Cliente 1 some sem fechar o canal (tela apagada): depois do tempo, aparece desconectado e pausa.
    (clientes[1] as unknown as { pararVida: () => void }).pararVida();
    (clientes[1] as unknown as { canal: null }).canal = null;
    relogio.avancar(TEMPOS.desconectado + TEMPOS.vida * 2, esvaziar);
    expect(host.partidaAtual!.pausada).toBe(true);
    expect(clientes[0].partida!.pausada).toBe(true);
    const restante = host.partidaAtual!.restanteMs!;
    expect(restante).toBeLessThan(30000);
    expect(restante).toBeGreaterThan(0);
    // Pausada, o tempo não corre.
    relogio.avancar(60000, esvaziar);
    expect(host.partidaAtual).not.toBeNull();
    expect(clientes[0].agir({ n: 1 })).toBe('A partida está pausada.');
  });

  it('prazo vence sem quedas', () => {
    const { rede, relogio, host, clientes } = montarSala({ par: parOuImpar }, 2, 'prazo2');
    const esvaziar = () => rede.esvaziar();
    clientes[0].escolher('par');
    clientes[0].iniciar();
    esvaziar();
    clientes[0].agir({ n: 2 });
    esvaziar();
    relogio.avancar(31000, esvaziar);
    expect(host.partidaAtual).toBeNull();
    expect(clientes[1].ultimaPartida!.fim!.vencedores).toEqual([0]); // 2 + 0 é par: assento 0
    const escolhas = (clientes[1].ultimaPartida!.partida.estado as EstadoPar).escolhas;
    expect(escolhas[clientes[0].ultimaPartida!.partida.assentos.indexOf(clientes[0].membro!)]).toBe(2);
    expect(escolhas.reduce((a, b) => a! + b!, 0)).toBe(2);
  });

  it('latência medida pelo eco do sinal de vida entra no ranking de sucessão', () => {
    const { rede, relogio, host, clientes } = montarSala({ quatro: quatroMulti }, 3, 'lat');
    relogio.avancar(TEMPOS.vida * 4, () => rede.esvaziar());
    const s = host.snapshot();
    expect(s.ranking.map((r) => r.membro)).toEqual(clientes.slice(1).map((c) => c.membro));
    expect(s.ranking.every((r) => r.latencia !== null && r.endereco)).toBe(true);
    expect(s.saguao.jogadores.every((j) => j.conectado)).toBe(true);
  });

  it('saguão: só o host escolhe; jogo fora do tamanho da sala não começa', () => {
    const { rede, host, clientes } = montarSala({ quatro: quatroMulti }, 3, 'saguao');
    clientes[1].escolher('quatro');
    rede.esvaziar();
    expect(clientes[1].erro?.codigo).toBe('nao-host');
    expect(clientes[1].situacao).toBe('conectado');
    clientes[0].escolher('quatro');
    clientes[0].iniciar();
    rede.esvaziar();
    expect(host.partidaAtual).toBeNull();
    expect(clientes[0].erro?.texto).toMatch(/2 jogadores/);
    expect(clientes[2].saguao!.jogo).toBe('quatro');
    expect(clientes[2].saguao!.jogadores).toHaveLength(3);
    expect(clientes[0].souHost).toBe(true);
    expect(clientes[1].souHost).toBe(false);
  });

  it('jogo com versão diferente some da lista comum', () => {
    const { rede, host, clientes } = montarSala({ quatro: quatroMulti }, 1, 'versao');
    const velho = new Cliente({ codigo: 'sala', perfil: { apelido: 'Velho', cor: 2 }, jogos: { quatro: { ...quatroMulti, versao: 0 } } });
    const [a, b] = rede.parLocal();
    host.aceitar(b);
    velho.conectar(a);
    rede.esvaziar();
    expect(clientes[0].saguao!.jogosComuns).toEqual([]);
  });

  it('recusa protocolo errado, código errado e sala cheia', () => {
    const rede = new RedeMemoria();
    const host = new Host({ codigo: 'abc', jogos: {}, relogio: new RelogioFalso(), max: 2 });
    const tentar = (codigo: string, protocolo = PROTOCOLO) => {
      const [a, b] = rede.parLocal();
      host.aceitar(b);
      const recebido: string[] = [];
      a.aoReceber((t) => recebido.push(t));
      a.enviar(codificar(1, { t: 'entrar', protocolo, codigo, perfil: { apelido: 'x', cor: 1 }, jogos: {} }));
      rede.esvaziar();
      return JSON.parse(recebido[0]);
    };
    expect(tentar('abc', 99)).toMatchObject({ t: 'erro', codigo: 'protocolo' });
    expect(tentar('errado')).toMatchObject({ t: 'erro', codigo: 'codigo' });
    expect(tentar('abc')).toMatchObject({ t: 'boas-vindas' });
    expect(tentar('abc')).toMatchObject({ t: 'boas-vindas' });
    expect(tentar('abc')).toMatchObject({ t: 'erro', codigo: 'cheia' });
  });

  it('reconexão pelo token volta ao mesmo membro e assento', () => {
    const { rede, host, clientes, reconectar } = montarSala({ quatro: quatroMulti }, 2, 'token');
    clientes[0].escolher('quatro');
    clientes[0].iniciar();
    rede.esvaziar();
    const c = clientes[1];
    const membro = c.membro, assento = c.meuAssento;
    (c as unknown as { canal: { fechar(): void } }).canal.fechar();
    rede.esvaziar();
    expect(host.partidaAtual!.pausada).toBe(true);
    expect(clientes[0].partida!.pausada).toBe(true);
    reconectar(c);
    rede.esvaziar();
    expect(c.membro).toBe(membro);
    expect(c.meuAssento).toBe(assento);
    expect(host.partidaAtual!.pausada).toBe(false);
    expect(host.saguao().jogadores).toHaveLength(2);
  });

  it('host sai: a sala fecha para todos; jogador sai: some do saguão', () => {
    const { rede, clientes } = montarSala({ quatro: quatroMulti }, 3, 'sair');
    clientes[2].sair();
    rede.esvaziar();
    expect(clientes[0].saguao!.jogadores).toHaveLength(2);
    clientes[0].sair();
    rede.esvaziar();
    expect(clientes[1].situacao).toBe('encerrada');
    expect(clientes[1].encerradaPor).toMatch(/encerrou/);
  });

  it('remover tira da sala e impede a volta com o mesmo token', () => {
    const { rede, host, clientes, reconectar } = montarSala({ quatro: quatroMulti }, 3, 'remover');
    clientes[0].remover(clientes[2].membro!);
    rede.esvaziar();
    expect(clientes[2].situacao).toBe('recusado');
    expect(host.saguao().jogadores).toHaveLength(2);
    reconectar(clientes[2]);
    rede.esvaziar();
    expect(clientes[2].erro?.codigo).toBe('removido');
  });
});
