/**
 * Sensação durante o jogo (pedido de 03/12/2026): vibração (Capacitor Haptics no APK, navigator.vibrate
 * no site), sons curtos gerados no código (Web Audio, sem arquivo de terceiros) e a tremida de erro.
 * Tudo obedece às preferências: vibração ligada por padrão, som desligado por padrão.
 */
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { nativo } from './plataforma.ts';
import { pref } from './preferencias.svelte.ts';

export type Evento = 'toque' | 'peca' | 'vez' | 'acerto' | 'erro' | 'vitoria' | 'derrota';

let audio: AudioContext | null = null;
function nota(freq: number, inicio: number, dur: number, vol = 0.12, tipo: OscillatorType = 'sine') {
  audio ??= new AudioContext();
  const t = audio.currentTime + inicio;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function som(e: Evento) {
  if (!pref.som) return;
  try {
    if (e === 'peca') nota(660, 0, 0.07, 0.08, 'triangle');
    else if (e === 'vez') { nota(587, 0, 0.1, 0.08); nota(784, 0.11, 0.16, 0.08); }
    else if (e === 'acerto') { nota(660, 0, 0.09, 0.09, 'triangle'); nota(880, 0.08, 0.14, 0.09, 'triangle'); }
    else if (e === 'toque') nota(520, 0, 0.04, 0.05, 'triangle');
    else if (e === 'erro') { nota(220, 0, 0.12, 0.1, 'square'); nota(180, 0.1, 0.16, 0.08, 'square'); }
    else if (e === 'vitoria') [523, 659, 784, 1047].forEach((f, k) => nota(f, k * 0.09, 0.22, 0.1));
    else if (e === 'derrota') [392, 330, 262].forEach((f, k) => nota(f, k * 0.12, 0.24, 0.09));
  } catch { /* sem áudio */ }
}

const PADRAO_WEB: Record<Evento, number | number[]> = { toque: 8, peca: 15, vez: [25, 70, 25], acerto: 25, erro: [40, 40, 40], vitoria: [30, 60, 30, 60, 60], derrota: [80] };

/** Quando o último retorno saiu: a jogada comum só soa se o jogo não deu um retorno próprio. */
let ultimoRetorno = 0;

/** Som curto de uma jogada comum. Quieto se o jogo já soou por conta própria neste instante. */
export function sentirJogada(): void {
  if (!pref.som) return;
  const pedido = performance.now();
  setTimeout(() => { if (ultimoRetorno < pedido - 30) som('toque'); }, 0);
}

/** Vibração crua, para padrões próprios dos jogos. Obedece à preferência. */
export function vibrar(padrao: number | number[] = 15): void {
  if (!pref.vibrar) return;
  if (nativo) {
    const ms = Array.isArray(padrao) ? padrao.reduce((t, x) => t + x, 0) : padrao;
    void (ms <= 20 ? Haptics.impact({ style: ImpactStyle.Light }) : Haptics.vibrate({ duration: Math.min(ms, 300) })).catch(() => {});
    return;
  }
  try { navigator.vibrate?.(padrao); } catch { /* sem vibração */ }
}

/** Retorno de um evento do jogo: vibração e som (cada um conforme a preferência). */
export function sentir(e: Evento): void {
  ultimoRetorno = performance.now();
  som(e);
  if (!pref.vibrar) return;
  if (nativo) {
    const p = e === 'erro' ? Haptics.notification({ type: NotificationType.Error })
      : e === 'vitoria' ? Haptics.notification({ type: NotificationType.Success })
      : e === 'derrota' ? Haptics.notification({ type: NotificationType.Warning })
      : e === 'vez' ? Haptics.vibrate({ duration: 60 })
      : Haptics.impact({ style: e === 'peca' || e === 'acerto' ? ImpactStyle.Medium : ImpactStyle.Light });
    void p.catch(() => {});
    return;
  }
  try { navigator.vibrate?.(PADRAO_WEB[e]); } catch { /* sem vibração */ }
}

/** A pessoa pediu menos movimento (no sistema ou na Aparência): animações feitas no código não rodam. */
export const menosMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches || ['nenhum', 'reduzido'].includes(document.documentElement.dataset.movimento ?? '');

/** Tremida curta no elemento (erro). Sem efeito com movimento reduzido. */
export function tremer(el: Element | null | undefined): void {
  if (!el || menosMovimento()) return;
  el.classList.remove('ja-tremer');
  void (el as HTMLElement).offsetWidth;
  el.classList.add('ja-tremer');
  el.addEventListener('animationend', () => el.classList.remove('ja-tremer'), { once: true });
}

/** Toque leve ao apertar botões e cartões (só no APK, onde a vibração é sutil). */
export function ligarToqueBotoes(): void {
  if (!nativo) return;
  document.addEventListener('pointerdown', (ev) => {
    const alvo = (ev.target as Element | null)?.closest('button:not(:disabled), .linha-config, [role="radio"]');
    if (alvo && pref.vibrar) void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
  }, { passive: true });
}
