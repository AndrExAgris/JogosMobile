/**
 * Partidas inteiras entre clientes-bot, com host e rede em memória: jogadas aleatórias
 * válidas (para achar bugs de regra) e, opcionalmente, quedas de clientes em momentos
 * aleatórios, conferindo que todos terminam com o mesmo estado do host.
 */
import { criarAleatorio } from '@ja/contrato';
import { Cliente } from './cliente.ts';
import type { FimPartida, QualquerJogo } from './contrato.ts';
import { Host, type OpcoesHost } from './host.ts';
import { RedeMemoria, RelogioFalso } from './memoria.ts';

interface OpcoesBots {
  /** Dados que só o host tem (ex.: banco de perguntas). */
  recursos?: (jogo: string) => unknown;
  jogo: QualquerJogo;
  jogadores: number;
  semente: string;
  opcoes?: Record<string, string>;
  /** Probabilidade, a cada passo, de um cliente (que não o do host) cair e voltar. */
  quedas?: number;
  maxPassos?: number;
  /** Chamado a cada passo, com host e clientes, para conferências extras. */
  conferir?: (host: Host, clientes: Cliente[]) => void;
}

interface ResultadoBots {
  fim: FimPartida | null;
  passos: number;
  quedas: number;
  host: Host;
  clientes: Cliente[];
}

const ENDERECO = '10.0.0.1:8765';

export function montarSala(jogos: Record<string, QualquerJogo>, jogadores: number, semente: string, recursos?: (jogo: string) => unknown, pensar?: OpcoesHost['pensar']) {
  const rede = new RedeMemoria();
  const relogio = new RelogioFalso();
  const rnd = criarAleatorio(semente);
  let n = 0;
  const aleatorio = () => `${semente}-${++n}-${rnd.bits31().toString(36)}`;
  const host = new Host({ codigo: 'sala', jogos, relogio, aleatorio, recursos, pensar });
  rede.servir(ENDERECO, (c) => host.aceitar(c, false));
  const clientes: Cliente[] = [];
  for (let i = 0; i < jogadores; i++) {
    const c = new Cliente({ codigo: 'sala', perfil: { apelido: `Bot ${i + 1}`, cor: i + 1 }, jogos, relogio, gerarId: () => `b${i}-${++n}` });
    if (i === 0) {
      // Jogador do aparelho do host: canal local, marcado como host.
      const [a, b] = rede.parLocal();
      host.aceitar(b, true);
      c.conectar(a);
    } else {
      c.conectar(rede.conectar(ENDERECO)!);
    }
    rede.esvaziar();
    clientes.push(c);
  }
  return { rede, relogio, host, clientes, rnd, reconectar: (c: Cliente, endereco = ENDERECO) => { c.conectar(rede.conectar(endereco)!); } };
}

/**
 * Um passo de bot: um cliente que pode agir faz uma jogada válida ao acaso. Devolve false
 * se ninguém pode jogar (partida acabada ou pausada).
 */
export function passoBot(jogo: QualquerJogo, clientes: Cliente[], rnd: { inteiro(n: number): number }): boolean {
  const prontos = clientes.filter((c) => c.situacao === 'conectado' && c.minhaVez && !c.temPendentes);
  if (!prontos.length) return false;
  const c = prontos[rnd.inteiro(prontos.length)];
  const jogadas = jogo.jogadasValidas!(c.partida!.estado, c.meuAssento);
  if (!jogadas.length) throw new Error(`Jogador da vez sem jogadas: ${JSON.stringify(c.partida!.estado)}`);
  const erro = c.agir(jogadas[rnd.inteiro(jogadas.length)]);
  if (erro) throw new Error(`Jogada válida recusada: ${erro}`);
  return true;
}

export function partidaComBots(o: OpcoesBots): ResultadoBots {
  const { rede, host, clientes, rnd, reconectar } = montarSala({ [o.jogo.id]: o.jogo }, o.jogadores, o.semente, o.recursos);
  clientes[0].escolher(o.jogo.id, o.opcoes);
  rede.esvaziar();
  clientes[0].iniciar();
  rede.esvaziar();
  if (!host.partidaAtual) throw new Error('A partida não começou: ' + (clientes[0].erro?.texto ?? '?'));
  let passos = 0, quedas = 0;
  const max = o.maxPassos ?? 5000;
  let fim: FimPartida | null = null;
  while (passos < max) {
    passos++;
    if (o.quedas && rnd.real() < o.quedas && clientes.length > 1) {
      const c = clientes[1 + rnd.inteiro(clientes.length - 1)];
      // Cai com ou sem ação pendente; a volta é pelo token.
      (c as unknown as { canal: { fechar(): void } | null }).canal?.fechar();
      rede.esvaziar();
      reconectar(c);
      rede.esvaziar();
      quedas++;
    }
    const p = host.partidaAtual;
    if (!p) { fim = clientes[0].ultimaPartida?.fim ?? null; break; }
    const prontos = clientes.filter((c) => c.minhaVez && !c.temPendentes);
    if (!prontos.length) throw new Error(`Ninguém pode jogar (passo ${passos}): ${JSON.stringify(p.estado)}`);
    const c = prontos[rnd.inteiro(prontos.length)];
    const jogadas = o.jogo.jogadasValidas!(c.partida!.estado, c.meuAssento);
    if (!jogadas.length) throw new Error(`Jogador da vez sem jogadas (passo ${passos}): ${JSON.stringify(p.estado)}`);
    const erro = c.agir(jogadas[rnd.inteiro(jogadas.length)]);
    if (erro) throw new Error(`Jogada válida recusada: ${erro}`);
    rede.esvaziar();
    o.conferir?.(host, clientes);
  }
  if (host.partidaAtual) throw new Error(`A partida não terminou em ${max} passos`);
  fim ??= clientes[0].ultimaPartida?.fim ?? null;
  return { fim, passos, quedas, host, clientes };
}
