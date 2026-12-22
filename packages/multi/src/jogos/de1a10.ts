/*
 * De 1 a 10 (13/12/2026), só no multiplayer. A ordem dos mestres é sorteada; em cada rodada, o mestre faz
 * uma pergunta em voz alta e cada um dos outros recebe um número de 1 a 10, sem repetir, e responde com
 * aquela intensidade. Quando o mestre está pronto, arrasta os nomes do menor para o maior número.
 * Pontos (14/12/2026): cada jogador na posição exata vale 2 para ele e 2 para o mestre; a uma posição da
 * certa, 1 para cada. Assim errar por pouco ainda conta. Os números aparecem no fim da rodada.
 */
import { criarAleatorio } from '@ja/contrato';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface EstadoDe1a10 {
  n: number;
  rodadas: { mestre: number; numeros: (number | null)[] }[];
  atual: number;
  fase: 'pergunta' | 'revelado';
  /** Ordem do mestre (assentos, do menor ao maior número), depois de enviada. */
  ordem: number[] | null;
  /** Assentos na posição certa, depois de revelado. */
  certos: number[];
  /** Assentos a uma posição da certa. */
  perto?: number[];
  ganhos: number[];
  pontos: number[];
  saiu: number[];
}

export type AcaoDe1a10 = { tipo: 'ordem'; assentos: number[] } | { tipo: 'proxima' };

/** Pontos por jogador na posição exata e a uma posição da certa (para ele e para o mestre). */
const PONTOS_CERTO = 2;
const PONTOS_PERTO = 1;

const ativos = (e: EstadoDe1a10) => Array.from({ length: e.n }, (_, i) => i).filter((i) => !e.saiu.includes(i));
const rodada = (e: EstadoDe1a10) => e.rodadas[e.atual];
/** Quem responde na rodada: todos menos o mestre e quem saiu. */
export const respondem = (e: EstadoDe1a10) => ativos(e).filter((i) => i !== rodada(e).mestre);
/** Ordem certa (do menor ao maior número). */
export const ordemCerta = (e: EstadoDe1a10) => respondem(e).sort((a, b) => (rodada(e).numeros[a] ?? 0) - (rodada(e).numeros[b] ?? 0));

function avancar(e: EstadoDe1a10, de: number): EstadoDe1a10 {
  let k = de;
  while (k < e.rodadas.length && e.saiu.includes(e.rodadas[k].mestre)) k++;
  return { ...e, atual: k, fase: 'pergunta', ordem: null, certos: [], perto: [], ganhos: Array(e.n).fill(0) };
}

export const de1a10Multi: JogoMulti<EstadoDe1a10, AcaoDe1a10, { voltas: string }> = {
  id: 'de1a10',
  nome: 'De 1 a 10',
  versao: 1,
  min: 3,
  max: 10,
  turno: 'simultaneo',
  oculto: true,
  opcoes: [{ id: 'voltas', titulo: 'Quantas vezes cada um é o mestre', valores: [{ id: '1', titulo: '1' }, { id: '2', titulo: '2' }] }],
  opcoesPadrao: { voltas: '1' },
  setup(n, o, semente) {
    const a = criarAleatorio(semente);
    const ordem = a.embaralhar(Array.from({ length: n }, (_, i) => i));
    const rodadas: EstadoDe1a10['rodadas'] = [];
    for (let v = 0; v < (o.voltas === '2' ? 2 : 1); v++) for (const mestre of ordem) {
      const sorteio = a.embaralhar([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      let k = 0;
      rodadas.push({ mestre, numeros: Array.from({ length: n }, (_, i) => (i === mestre ? null : sorteio[k++])) });
    }
    return { n, rodadas, atual: 0, fase: 'pergunta', ordem: null, certos: [], ganhos: Array(n).fill(0), pontos: Array(n).fill(0), saiu: [] };
  },
  aplicarAcao(e, j, a) {
    if (e.atual >= e.rodadas.length) return recusar('A partida acabou.');
    if (e.saiu.includes(j)) return recusar('Você saiu desta partida.');
    const r = rodada(e);
    if (j !== r.mestre) return recusar('Só o mestre da rodada faz isso.');
    if (a?.tipo === 'ordem') {
      if (e.fase !== 'pergunta') return recusar('A ordem já foi enviada.');
      const quem = respondem(e);
      const lista = Array.isArray(a.assentos) ? a.assentos : [];
      if (lista.length !== quem.length || new Set(lista).size !== lista.length || !lista.every((x) => quem.includes(x))) return recusar('Ordene todos os jogadores.');
      const certa = ordemCerta(e);
      const certos = lista.filter((x, k) => certa[k] === x);
      const perto = lista.filter((x, k) => Math.abs(certa.indexOf(x) - k) === 1);
      const ganhos = Array(e.n).fill(0);
      for (const x of certos) ganhos[x] = PONTOS_CERTO;
      for (const x of perto) ganhos[x] = PONTOS_PERTO;
      ganhos[r.mestre] = certos.length * PONTOS_CERTO + perto.length * PONTOS_PERTO;
      return { estado: { ...e, fase: 'revelado', ordem: lista, certos, perto, ganhos, pontos: e.pontos.map((v, i) => v + ganhos[i]) } };
    }
    if (a?.tipo === 'proxima') {
      if (e.fase !== 'revelado') return recusar('Envie a ordem primeiro.');
      return { estado: avancar(e, e.atual + 1) };
    }
    return recusar('Ação desconhecida.');
  },
  visao: (e) => e,
  vez: (e) => (e.atual >= e.rodadas.length ? [] : [rodada(e).mestre]),
  fim(e) {
    if (e.atual < e.rodadas.length) return null;
    const quem = ativos(e);
    const max = Math.max(...quem.map((i) => e.pontos[i]));
    const v = quem.filter((i) => e.pontos[i] === max);
    return v.length === quem.length && quem.length > 1 ? { vencedores: [], empate: true, motivo: `Todos com ${max} pontos` } : { vencedores: v, motivo: `${max} pontos` };
  },
  retirar(e, assento) {
    const n = { ...e, saiu: [...e.saiu, assento] };
    if (n.atual >= n.rodadas.length) return n;
    if (rodada(n).mestre === assento || (n.fase === 'pergunta' && respondem(n).length < 1)) return avancar(n, n.atual + 1);
    return n;
  },
  jogadasValidas(e, j) {
    if (e.atual >= e.rodadas.length || j !== rodada(e).mestre) return [];
    return e.fase === 'pergunta' ? [{ tipo: 'ordem', assentos: respondem(e) }] : [{ tipo: 'proxima' }];
  },
};
