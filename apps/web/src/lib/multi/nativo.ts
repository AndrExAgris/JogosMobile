/**
 * Servidor da sala no aparelho do host: plugin nativo (Kotlin, `ServidorSalaPlugin`) que
 * só transporta texto. Cada conexão vira um `Canal` entregue ao host do @ja/multi.
 */
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { Canal } from '@ja/multi';

export interface Endereco { interface: string; ip: string }

interface ServidorSalaPlugin {
  iniciar(o: { porta?: number }): Promise<{ porta: number; enderecos: Endereco[] }>;
  enviar(o: { id: string; texto: string }): Promise<void>;
  fecharConexao(o: { id: string }): Promise<void>;
  parar(): Promise<void>;
  enderecos(): Promise<{ enderecos: Endereco[] }>;
  addListener(evento: 'conexao', cb: (e: { id: string; remoto: string }) => void): Promise<PluginListenerHandle>;
  addListener(evento: 'mensagem', cb: (e: { id: string; texto: string }) => void): Promise<PluginListenerHandle>;
  addListener(evento: 'fechada', cb: (e: { id: string }) => void): Promise<PluginListenerHandle>;
}

const ServidorSala = registerPlugin<ServidorSalaPlugin>('ServidorSala');

class CanalNativo implements Canal {
  private recebe: ((t: string) => void)[] = [];
  private fecha: (() => void)[] = [];
  aberto = true;
  constructor(readonly id: string, readonly remoto: string) {}
  enviar(texto: string) { if (this.aberto) void ServidorSala.enviar({ id: this.id, texto }); }
  aoReceber(cb: (t: string) => void) { this.recebe.push(cb); }
  aoFechar(cb: () => void) { this.fecha.push(cb); }
  fechar() {
    if (!this.aberto) return;
    void ServidorSala.fecharConexao({ id: this.id });
    this.fechou();
  }
  receber(texto: string) { if (this.aberto) for (const cb of this.recebe) cb(texto); }
  fechou() {
    if (!this.aberto) return;
    this.aberto = false;
    for (const cb of this.fecha) cb();
  }
}

export interface ServidorAberto {
  porta: number;
  enderecos: Endereco[];
  parar(): Promise<void>;
}

/** Sobe o servidor e entrega cada conexão nova a `aceitar`. */
export async function abrirServidor(aceitar: (c: Canal) => void): Promise<ServidorAberto> {
  const canais = new Map<string, CanalNativo>();
  const ouvintes = await Promise.all([
    ServidorSala.addListener('conexao', ({ id, remoto }) => {
      const c = new CanalNativo(id, remoto);
      canais.set(id, c);
      aceitar(c);
    }),
    ServidorSala.addListener('mensagem', ({ id, texto }) => canais.get(id)?.receber(texto)),
    ServidorSala.addListener('fechada', ({ id }) => {
      canais.get(id)?.fechou();
      canais.delete(id);
    }),
  ]);
  try {
    const { porta, enderecos } = await ServidorSala.iniciar({});
    return {
      porta, enderecos,
      async parar() {
        for (const c of canais.values()) c.fechou();
        canais.clear();
        await ServidorSala.parar();
        for (const o of ouvintes) await o.remove();
      },
    };
  } catch (e) {
    for (const o of ouvintes) await o.remove();
    throw e;
  }
}

export async function enderecosLocais(): Promise<Endereco[]> {
  return (await ServidorSala.enderecos()).enderecos;
}
