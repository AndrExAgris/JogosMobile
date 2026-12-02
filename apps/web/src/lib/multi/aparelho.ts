/** O que a sala pede ao aparelho (plugin `AparelhoSalaPlugin`). No navegador, nada acontece. */
import { registerPlugin } from '@capacitor/core';
import { nativo } from '../plataforma.ts';

interface AparelhoSalaPlugin {
  telaLigada(o: { ligada: boolean }): Promise<void>;
  servico(o: { ligado: boolean; texto?: string }): Promise<void>;
  bateria(): Promise<{ ignorando: boolean }>;
  pedirBateria(): Promise<void>;
}

const Aparelho = registerPlugin<AparelhoSalaPlugin>('AparelhoSala');

let telaAtual = false;
export function telaLigada(ligada: boolean) {
  if (!nativo || ligada === telaAtual) return;
  telaAtual = ligada;
  void Aparelho.telaLigada({ ligada }).catch(() => {});
}

let servicoAtual = '';
/** Serviço em primeiro plano do host; `texto` vai na notificação (vazio desliga). */
export function servicoHost(texto: string) {
  if (!nativo || texto === servicoAtual) return;
  servicoAtual = texto;
  void Aparelho.servico({ ligado: !!texto, texto }).catch(() => {});
}

export async function bateriaLiberada(): Promise<boolean> {
  if (!nativo) return true;
  try { return (await Aparelho.bateria()).ignorando; } catch { return true; }
}

export async function pedirBateria(): Promise<void> {
  if (nativo) await Aparelho.pedirBateria().catch(() => {});
}
