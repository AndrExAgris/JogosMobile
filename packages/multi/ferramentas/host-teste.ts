/**
 * Host de teste no computador: sobe uma sala de verdade (WebSocket) com um bot como
 * jogador do host, que escolhe o jogo, começa quando alguém entra e joga ao acaso.
 * Serve para testar o app (ou o site em modo de desenvolvimento) sem dois celulares.
 *
 *   pnpm --filter @ja/multi host-teste [jogo] [robôs extras] [mínimo para começar]
 */
import { CATEGORIAS } from '@ja/nucleo-trivia/perguntas';
import { jogarIA } from '@ja/nucleo-tabuleiro/ia';
import { networkInterfaces } from 'node:os';
import { WebSocketServer, type WebSocket } from 'ws';
import { Cliente } from '../src/cliente.ts';
import { codificarConvite } from '../src/convite.ts';
import { Host } from '../src/host.ts';
import { parLocal } from '../src/memoria.ts';
import type { Canal } from '../src/transporte.ts';
import { JOGOS_MULTI } from '../src/jogos/index.ts';

const jogo = process.argv[2] ?? 'quatro';
const PORTA = 8765;
const codigo = 'teste';
/** Perguntas de mentira para o Quiz (o banco de verdade fica no app). */
const BANCO_FALSO = CATEGORIAS.flatMap((c) => Array.from({ length: 40 }, (_, i) => ({ c, t: `t${i % 4}`, d: 1 + (i % 5), p: `Pergunta ${i + 1} de ${c}?`, r: 'Certa', e: ['Errada 1', 'Errada 2', 'Errada 3'] })));

const host = new Host({ recursos: (j) => (j === 'quiz' ? BANCO_FALSO : undefined), codigo, jogos: JOGOS_MULTI, pensar: (jogo, estado, nivel) => jogarIA(jogo, estado, nivel) });

const ws = new WebSocketServer({ port: PORTA });
ws.on('connection', (sock: WebSocket, req) => {
  const fecha: (() => void)[] = [];
  const canal: Canal = {
    remoto: req.socket.remoteAddress,
    enviar: (t) => { if (sock.readyState === sock.OPEN) sock.send(t); },
    aoReceber: (cb) => { sock.on('message', (d) => cb(d.toString())); },
    aoFechar: (cb) => { fecha.push(cb); },
    fechar: () => sock.close(),
  };
  let fechou = false;
  sock.on('close', () => { if (!fechou) { fechou = true; fecha.forEach((cb) => cb()); } });
  console.log('conexão de', req.socket.remoteAddress);
  host.aceitar(canal);
});

const ip = Object.values(networkInterfaces()).flat().find((i) => i && i.family === 'IPv4' && !i.internal)?.address ?? '127.0.0.1';
/** Robô que joga ao acaso; o primeiro é o jogador do host (escolhe o jogo e começa). */
function robo(nome: string, cor: number, ehHost: boolean) {
  const bot = new Cliente({ codigo, perfil: { apelido: nome, cor }, jogos: JOGOS_MULTI });
  const [a, b] = parLocal();
  host.aceitar(b, ehHost);
  bot.conectar(a);
  let pensando = false;
  bot.ouvir(() => {
    const s = bot.saguao;
    if (!s) return;
    if (!bot.partida) {
      if (!ehHost) return;
      const presentes = s.jogadores.filter((j) => j.conectado).length;
      if (s.jogo !== jogo && s.jogosComuns.includes(jogo)) bot.escolher(jogo);
      else if (s.jogo === jogo && presentes >= Math.max(JOGOS_MULTI[jogo].min, extras + 2, minimo) && !bot.ultimaPartida) setTimeout(() => bot.iniciar(), 800);
      return;
    }
    if (bot.minhaVez && !bot.temPendentes && !pensando) {
      pensando = true;
      setTimeout(() => {
        pensando = false;
        if (!bot.minhaVez) return;
        const j = JOGOS_MULTI[bot.partida!.jogo].jogadasValidas!(bot.partida!.estado, bot.meuAssento);
        if (j.length) bot.agir(j[Math.floor(Math.random() * j.length)]);
      }, 700 + Math.random() * 500);
    }
  });
}
/** Robôs além do host (segundo argumento): para jogos de 3 ou mais. */
const extras = Number(process.argv[3] ?? 0);
/** Mínimo de jogadores na sala para o robô começar (terceiro argumento). */
const minimo = Number(process.argv[4] ?? 0);
robo('Robô', 5, true);
for (let i = 0; i < extras; i++) robo(`Robô ${i + 2}`, 6 + i, false);

console.log(`Sala de teste (${jogo}) em ws://${ip}:${PORTA}`);
console.log('Convite (QR ou colar no modo dev):');
console.log(codificarConvite({ codigo, ip, porta: PORTA }));
