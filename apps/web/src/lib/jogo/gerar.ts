/**
 * Roda um gerador pesado (ou o lance do computador) no Web Worker, sem travar a tela.
 *
 * Um worker por fila: 'tela' (a partida que a pessoa espera), 'reserva' (partidas guardadas em segundo
 * plano) e 'ia' (lance do computador). Cada worker atende um pedido por vez, então um pedido que não
 * termina seguraria todos os seguintes da mesma fila, em qualquer jogo (foi o que aconteceu com a
 * Charada difícil, que chegava a minutos). Por isso cada pedido tem prazo: estourou, o worker é
 * encerrado e recriado, os pedidos que estavam nele falham, e o pedido é refeito uma vez (com outra
 * semente, quando os argumentos vêm de uma função). O mesmo vale se o worker morrer.
 */
type Fila = 'tela' | 'reserva' | 'ia';

/** A Palavra Cruzada densa e o Sudoku com regras têm prazo interno (até 20 s); o daqui é a última rede. */
const PRAZO: Record<Fila, number> = { tela: 30000, reserva: 120000, ia: 30000 };

interface Pendente { ok: (v: unknown) => void; falha: (e: Error) => void; relogio: ReturnType<typeof setTimeout> }
interface Trabalhador { worker: Worker; pendentes: Map<number, Pendente> }

const filas = new Map<Fila, Trabalhador>();
let proximo = 1;

export class GeracaoDemorou extends Error {
  constructor() { super('A partida demorou demais para ficar pronta. Tente de novo.'); }
}

/** Encerra o worker da fila e faz falhar tudo o que estava esperando nele. */
function descartar(fila: Fila, erro: Error) {
  const t = filas.get(fila);
  if (!t) return;
  filas.delete(fila);
  t.worker.terminate();
  for (const p of t.pendentes.values()) { clearTimeout(p.relogio); p.falha(erro); }
  t.pendentes.clear();
}

function obter(fila: Fila): Trabalhador {
  let t = filas.get(fila);
  if (t) return t;
  const worker = new Worker(new URL('./trabalhador.ts', import.meta.url), { type: 'module' });
  const novo: Trabalhador = { worker, pendentes: new Map() };
  worker.onmessage = (e: MessageEvent<{ id: number; ok: boolean; resultado?: unknown; erro?: string }>) => {
    const p = novo.pendentes.get(e.data.id);
    if (!p) return;
    novo.pendentes.delete(e.data.id);
    clearTimeout(p.relogio);
    if (e.data.ok) p.ok(e.data.resultado);
    else p.falha(new Error(e.data.erro));
  };
  // Worker que morreu (falta de memória, erro ao carregar): recomeça do zero no próximo pedido.
  worker.onerror = (e) => { e.preventDefault(); if (filas.get(fila) === novo) descartar(fila, new GeracaoDemorou()); };
  worker.onmessageerror = () => { if (filas.get(fila) === novo) descartar(fila, new GeracaoDemorou()); };
  filas.set(fila, novo);
  t = novo;
  return t;
}

function pedir<T>(fila: Fila, nome: string, args: unknown): Promise<T> {
  const t = obter(fila);
  const id = proximo++;
  return new Promise<T>((ok, falha) => {
    const relogio = setTimeout(() => { if (filas.get(fila) === t) descartar(fila, new GeracaoDemorou()); }, PRAZO[fila]);
    t.pendentes.set(id, { ok: ok as (v: unknown) => void, falha, relogio });
    t.worker.postMessage({ id, nome, args });
  });
}

/**
 * Pede ao worker. `args` pode ser uma função: aí a segunda tentativa (depois de um prazo estourado
 * ou de o worker morrer) chama de novo e sai com outra semente.
 */
export async function gerarNoFundo<T>(nome: string, args: unknown, fila: Fila = 'tela'): Promise<T> {
  const montar = () => (typeof args === 'function' ? (args as () => unknown)() : args);
  try {
    return await pedir<T>(fila, nome, montar());
  } catch (e) {
    if (!(e instanceof GeracaoDemorou)) throw e;
    return await pedir<T>(fila, nome, montar());
  }
}
