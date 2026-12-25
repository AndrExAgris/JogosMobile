/** Salas abertas na mesma rede Wi-Fi: anúncio do host e lista de quem vai entrar (plugin `AnuncioSalaPlugin`). */
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { dadosDoAnuncio, lerAnuncio, type Convite, type SalaPerto } from '@ja/multi';
import { nativo } from '../plataforma.ts';

interface AnuncioSalaPlugin {
  anunciar(o: { porta: number; dados: Record<string, string> }): Promise<void>;
  calar(): Promise<void>;
  procurar(): Promise<void>;
  pararBusca(): Promise<void>;
  addListener(evento: 'sala', cb: (d: { nome: string; dados: Record<string, string> }) => void): Promise<PluginListenerHandle>;
  addListener(evento: 'sumiu', cb: (d: { nome: string }) => void): Promise<PluginListenerHandle>;
}
const AnuncioSala = registerPlugin<AnuncioSalaPlugin>('AnuncioSala');

/** Falhou? O QR continua valendo, então ninguém precisa saber. */
export const anunciar = (c: Convite, apelido: string) => (nativo ? AnuncioSala.anunciar({ porta: c.porta, dados: dadosDoAnuncio(c, apelido) }).catch(() => {}) : Promise.resolve());
export const calar = () => (nativo ? AnuncioSala.calar().catch(() => {}) : Promise.resolve());

/** Procura salas até a função devolvida ser chamada; `mudou` recebe a lista inteira a cada novidade. */
export function procurarSalas(mudou: (salas: SalaPerto[]) => void): () => void {
  if (!nativo) return () => {};
  const achadas = new Map<string, SalaPerto>();
  let ativo = true;
  const avisar = () => { if (ativo) mudou([...new Map([...achadas.values()].map((s) => [s.convite.codigo, s])).values()]); };
  const ouvintes = [
    AnuncioSala.addListener('sala', ({ nome, dados }) => { const s = lerAnuncio(dados); if (s) { achadas.set(nome, s); avisar(); } }),
    AnuncioSala.addListener('sumiu', ({ nome }) => { if (achadas.delete(nome)) avisar(); }),
  ];
  const comecar = () => {
    if (document.visibilityState !== 'visible') { void AnuncioSala.pararBusca().catch(() => {}); return; }
    // Começa do zero: uma sala que fechou enquanto o app estava no fundo não avisaria que sumiu.
    achadas.clear();
    avisar();
    void AnuncioSala.procurar().catch(() => {});
  };
  document.addEventListener('visibilitychange', comecar);
  void Promise.all(ouvintes).then(() => { if (ativo) comecar(); }).catch(() => {});
  return () => {
    ativo = false;
    document.removeEventListener('visibilitychange', comecar);
    void AnuncioSala.pararBusca().catch(() => {});
    for (const o of ouvintes) void o.then((h) => h.remove()).catch(() => {});
  };
}
