/** Rede própria da sala: hotspot só do app no host e conexão a ele nos outros (plugin `RedeSalaPlugin`). */
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface DadosRede { nome: string; senha: string; bssid?: string }

interface RedeSalaPlugin {
  criar(): Promise<DadosRede & { ip?: string }>;
  parar(): Promise<void>;
  conectar(o: DadosRede): Promise<void>;
  desconectar(): Promise<void>;
  addListener(evento: 'redeCaiu' | 'redePerdida', cb: () => void): Promise<PluginListenerHandle>;
}

export const RedeSala = registerPlugin<RedeSalaPlugin>('RedeSala');

/** Mensagem do plugin (já em português) ou uma genérica. */
export const motivo = (e: unknown, padrao: string) => (e as { message?: string })?.message || padrao;
