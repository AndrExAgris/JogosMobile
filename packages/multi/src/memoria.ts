/**
 * Transporte em memória. Nos testes, a entrega é por fila (`esvaziar` processa tudo, na
 * ordem), o que deixa as partidas determinísticas; no app, `parLocal` liga o jogador do
 * próprio host ao host com entrega assíncrona.
 */
import type { Canal, Relogio } from './transporte.ts';

class PontaMemoria implements Canal {
  outra!: PontaMemoria;
  private recebe: ((t: string) => void)[] = [];
  private fecha: (() => void)[] = [];
  aberta = true;
  constructor(private readonly entregar: (fn: () => void) => void, readonly remoto?: string) {}
  enviar(texto: string) {
    if (!this.aberta) return;
    const destino = this.outra;
    this.entregar(() => {
      if (destino.aberta) for (const cb of destino.recebe) cb(texto);
    });
  }
  aoReceber(cb: (t: string) => void) { this.recebe.push(cb); }
  aoFechar(cb: () => void) { this.fecha.push(cb); }
  fechar() {
    if (!this.aberta) return;
    this.aberta = false;
    const outra = this.outra;
    for (const cb of this.fecha) cb();
    this.entregar(() => {
      if (!outra.aberta) return;
      outra.aberta = false;
      for (const cb of outra.fecha) cb();
    });
  }
}

function par(entregar: (fn: () => void) => void, remotoA?: string, remotoB?: string): [Canal & { aberta: boolean }, Canal & { aberta: boolean }] {
  const a = new PontaMemoria(entregar, remotoA), b = new PontaMemoria(entregar, remotoB);
  a.outra = b; b.outra = a;
  return [a, b];
}

/** Par de canais ligados com entrega assíncrona (jogador do próprio host). */
export function parLocal(): [Canal, Canal] {
  return par((fn) => queueMicrotask(fn));
}

/** Rede simulada para os testes: endereços, conexões, quedas e fila de entrega. */
export class RedeMemoria {
  private fila: (() => void)[] = [];
  private servidores = new Map<string, (c: Canal) => void>();
  private abertos: Canal[] = [];
  private proximoIp = 2;

  private entregar = (fn: () => void) => { this.fila.push(fn); };

  servir(endereco: string, aceitar: (c: Canal) => void) { this.servidores.set(endereco, aceitar); }
  pararDeServir(endereco: string) { this.servidores.delete(endereco); }

  /** Liga um cliente ao servidor do endereço. Devolve o canal do cliente, ou null se ninguém serve ali. */
  conectar(endereco: string): Canal | null {
    const aceitar = this.servidores.get(endereco);
    if (!aceitar) return null;
    const ip = `10.0.0.${this.proximoIp++}`;
    const [cliente, servidor] = par(this.entregar, endereco, ip);
    this.abertos.push(cliente, servidor);
    this.entregar(() => aceitar(servidor));
    return cliente;
  }

  /** Par local (jogador do aparelho do host), entregando pela mesma fila. */
  parLocal(): [Canal, Canal] {
    const [a, b] = par(this.entregar);
    this.abertos.push(a, b);
    return [a, b];
  }

  /** Entrega só a próxima mensagem da fila. */
  passo(): boolean {
    const fn = this.fila.shift();
    fn?.();
    return !!fn;
  }

  /** Processa a fila até acabar (ou até `limite` entregas, para pegar laços infinitos). */
  esvaziar(limite = 1_000_000): number {
    let n = 0;
    while (this.fila.length) {
      if (++n > limite) throw new Error('Rede em memória não parou de entregar');
      this.fila.shift()!();
    }
    return n;
  }

  /** Mensagens esperando entrega. */
  get pendentes() { return this.fila.length; }
}

/** Relógio de mentira para os testes: o tempo só anda com `avancar`. */
export class RelogioFalso implements Relogio {
  private t = 0;
  private timers: { quando: number; fn: () => void; id: number }[] = [];
  private seq = 0;
  agora() { return this.t; }
  depois(ms: number, fn: () => void) {
    const id = ++this.seq;
    this.timers.push({ quando: this.t + ms, fn, id });
    return () => { this.timers = this.timers.filter((x) => x.id !== id); };
  }
  /** Avança o tempo, disparando os timers na ordem; `entre` roda depois de cada disparo (para esvaziar a rede). */
  avancar(ms: number, entre?: () => void) {
    const alvo = this.t + ms;
    for (;;) {
      this.timers.sort((a, b) => a.quando - b.quando || a.id - b.id);
      const prox = this.timers[0];
      if (!prox || prox.quando > alvo) break;
      this.timers.shift();
      this.t = prox.quando;
      prox.fn();
      entre?.();
    }
    this.t = alvo;
  }
}
