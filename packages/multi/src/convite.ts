/**
 * Convite da sala: tudo o que vai no QR. Código da sala, versão do protocolo, IP e porta
 * do host e, só no modo "Criar rede", nome, senha e BSSID do hotspot do app.
 */
import { PROTOCOLO } from './mensagens.ts';

export interface Convite {
  protocolo: number;
  codigo: string;
  /** IP do host na rede da sala. */
  ip: string;
  porta: number;
  rede?: { nome: string; senha: string; bssid?: string };
}

const PREFIXO = 'MINIJOGOS:';

export function codificarConvite(c: Omit<Convite, 'protocolo'> & { protocolo?: number }): string {
  const v: Record<string, unknown> = { v: c.protocolo ?? PROTOCOLO, s: c.codigo, h: `${c.ip}:${c.porta}` };
  if (c.rede) v.w = c.rede.bssid ? [c.rede.nome, c.rede.senha, c.rede.bssid] : [c.rede.nome, c.rede.senha];
  return PREFIXO + JSON.stringify(v);
}

/** Lê o texto de um QR. Devolve null se não for convite do Minijogos. */
export function lerConvite(texto: string): Convite | null {
  if (!texto.startsWith(PREFIXO)) return null;
  try {
    const v = JSON.parse(texto.slice(PREFIXO.length));
    if (typeof v?.v !== 'number' || typeof v.s !== 'string' || typeof v.h !== 'string') return null;
    const k = v.h.lastIndexOf(':');
    const ip = v.h.slice(0, k), porta = Number(v.h.slice(k + 1));
    if (k <= 0 || !Number.isInteger(porta)) return null;
    const c: Convite = { protocolo: v.v, codigo: v.s, ip, porta };
    if (Array.isArray(v.w) && typeof v.w[0] === 'string' && typeof v.w[1] === 'string') {
      c.rede = { nome: v.w[0], senha: v.w[1], ...(typeof v.w[2] === 'string' ? { bssid: v.w[2] } : {}) };
    }
    return c;
  } catch {
    return null;
  }
}

/** Escolhe o IP para o modo "Usar esta rede": o do Wi-Fi (wlan), nunca o dos dados móveis. */
export function ipDoWifi(enderecos: { interface: string; ip: string }[]): string | null {
  const wifi = enderecos.filter((e) => /^wlan/.test(e.interface));
  return (wifi[0] ?? null)?.ip ?? null;
}

/** IP do hotspot criado pelo app (ap0, swlan0, wlan1...), para o modo "Criar rede". */
export function ipDoHotspot(enderecos: { interface: string; ip: string }[]): string | null {
  const ap = enderecos.find((e) => /^(ap|swlan|softap|wlan[1-9])/.test(e.interface)) ?? enderecos.find((e) => /^192\.168\.(43|49)\./.test(e.ip));
  return ap?.ip ?? null;
}
