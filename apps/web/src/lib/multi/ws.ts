/** Canal do cliente: o WebSocket do próprio JavaScript, ligado ao servidor do host. */
import type { Canal } from '@ja/multi';

export function conectarWs(url: string, limiteMs: number): Promise<Canal> {
  return new Promise((resolve, reject) => {
    let ws: WebSocket;
    try { ws = new WebSocket(url); } catch (e) { reject(e); return; }
    const recebe: ((t: string) => void)[] = [];
    const fecha: (() => void)[] = [];
    let aberto = false, fechado = false;
    const tempo = setTimeout(() => { if (!aberto) { ws.close(); reject(new Error('tempo')); } }, limiteMs);
    const canal: Canal = {
      enviar: (t) => { if (ws.readyState === WebSocket.OPEN) ws.send(t); },
      aoReceber: (cb) => { recebe.push(cb); },
      aoFechar: (cb) => { fecha.push(cb); },
      fechar: () => ws.close(),
    };
    ws.onopen = () => { aberto = true; clearTimeout(tempo); resolve(canal); };
    ws.onmessage = (e) => { if (typeof e.data === 'string') for (const cb of recebe) cb(e.data); };
    ws.onerror = () => { if (!aberto) { clearTimeout(tempo); reject(new Error('erro')); } };
    ws.onclose = () => {
      clearTimeout(tempo);
      if (!aberto) { reject(new Error('fechado')); return; }
      if (fechado) return;
      fechado = true;
      for (const cb of fecha) cb();
    };
  });
}
