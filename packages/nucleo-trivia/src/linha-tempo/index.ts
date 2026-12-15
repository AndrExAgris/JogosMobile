/*
 * Linha do Tempo (13/12/2026). Começa com um acontecimento já na linha, com o ano. A cada vez, sai um
 * acontecimento novo, e o jogador escolhe onde ele entra. Certo: fica, com o ano. Errado: perde uma vida, e o
 * acontecimento entra no lugar certo, marcado. Três erros acabam a partida; a pontuação é o número de acertos.
 * Acontecimentos do mesmo ano podem ficar em qualquer ordem entre si.
 */
import type { Aleatorio } from '@ja/contrato';
import eventos from '../../../../data/linha-tempo/eventos.json';

export interface Acontecimento { ano: number; texto: string }
export const ACONTECIMENTOS: Acontecimento[] = (eventos as { ano: number; texto: string }[]).map(({ ano, texto }) => ({ ano, texto }));
export const VIDAS = 3;

export interface Colocado extends Acontecimento { errado?: boolean }
export interface EstadoLinha {
  baralho: Acontecimento[];
  linha: Colocado[];
  acertos: number;
  erros: number;
}

/**
 * Partida nova. `vistos` (15/12/2026): textos que saíram nas últimas partidas deste aparelho; vão para o fim
 * do baralho, então só voltam quando os outros acabarem (antes, em 4 partidas saíam uns 8 repetidos).
 */
export function novaLinha(a: Aleatorio, vistos: readonly string[] = []): EstadoLinha {
  const ja = new Set(vistos);
  const embaralhado = a.embaralhar([...ACONTECIMENTOS]);
  const baralho = [...embaralhado.filter((x) => !ja.has(x.texto)), ...embaralhado.filter((x) => ja.has(x.texto))];
  const primeiro = baralho.shift()!;
  return { baralho, linha: [primeiro], acertos: 0, erros: 0 };
}

export const atual = (e: EstadoLinha): Acontecimento | null => e.baralho[0] ?? null;
export const acabou = (e: EstadoLinha) => e.erros >= VIDAS || !e.baralho.length;

/** O ano cabe na posição (entre o anterior e o seguinte, aceitando anos iguais)? */
export function cabe(linha: Acontecimento[], pos: number, ano: number) {
  return (pos === 0 || linha[pos - 1].ano <= ano) && (pos >= linha.length || linha[pos].ano >= ano);
}
/** Posição certa (a primeira que cabe). */
export const posicaoCerta = (linha: Acontecimento[], ano: number) => {
  for (let i = 0; i <= linha.length; i++) if (cabe(linha, i, ano)) return i;
  return linha.length;
};

/** Coloca o acontecimento da vez na posição `pos` (0 = antes de todos). */
export function colocar(e: EstadoLinha, pos: number): { estado: EstadoLinha; certo: boolean; onde: number } {
  const ev = atual(e);
  if (!ev || acabou(e)) return { estado: e, certo: false, onde: -1 };
  const certo = cabe(e.linha, pos, ev.ano);
  const onde = certo ? pos : posicaoCerta(e.linha, ev.ano);
  const linha = [...e.linha];
  linha.splice(onde, 0, certo ? { ...ev } : { ...ev, errado: true });
  return { estado: { baralho: e.baralho.slice(1), linha, acertos: e.acertos + (certo ? 1 : 0), erros: e.erros + (certo ? 0 : 1) }, certo, onde };
}

/** Ano para mostrar: "1500", "44 a.C.". */
export const formatarAno = (a: number) => (a < 0 ? `${-a} a.C.` : String(a));
