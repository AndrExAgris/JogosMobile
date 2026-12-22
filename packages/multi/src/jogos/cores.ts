/*
 * Pistas de Cor no multiplayer (13/12/2026); a mesma regra serve ao jogo num aparelho só (passando o celular).
 * Em cada rodada, quem dá a dica (rodízio) vê a cor-alvo e diz uma palavra; cada um marca uma casa. Depois,
 * uma segunda dica de até duas palavras, e cada um marca mais uma casa. Revelado o alvo: 3 pontos na casa
 * exata, 1 em qualquer das 8 em volta (14/12/2026); quem deu a dica ganha 1 por marca no 3 × 3 em volta do alvo.
 * As marcas de uma etapa só aparecem para os outros quando todos marcaram.
 */
import { criarAleatorio } from '@ja/contrato';
import { casaValida, pontosDador, pontosMarca, sortearCasa } from '@ja/nucleo-trivia/cores';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface EstadoCores {
  n: number;
  rodadas: { dador: number; alvo: number }[];
  atual: number;
  fase: 'pista1' | 'marca1' | 'pista2' | 'marca2' | 'revelado';
  /** Marcas de cada assento: [primeira, segunda]. */
  marcas: [number | null, number | null][];
  ganhos: number[];
  pontos: number[];
  saiu: number[];
}

export type AcaoCores = { tipo: 'dei-dica' } | { tipo: 'marcar'; casa: number } | { tipo: 'proxima' };

const ativos = (e: EstadoCores) => Array.from({ length: e.n }, (_, i) => i).filter((i) => !e.saiu.includes(i));
const rodada = (e: EstadoCores) => e.rodadas[e.atual];
const etapa = (e: EstadoCores) => (e.fase === 'marca2' || e.fase === 'pista2' ? 1 : 0);
const vazias = (n: number) => Array.from({ length: n }, () => [null, null] as [number | null, number | null]);

/** Quem ainda precisa marcar nesta etapa. */
export const faltamMarcar = (e: EstadoCores) =>
  e.fase === 'marca1' || e.fase === 'marca2' ? ativos(e).filter((i) => i !== rodada(e).dador && e.marcas[i][etapa(e)] === null) : [];

function seguir(e: EstadoCores): EstadoCores {
  if (faltamMarcar(e).length || (e.fase !== 'marca1' && e.fase !== 'marca2')) return e;
  if (e.fase === 'marca1') return { ...e, fase: 'pista2' };
  const r = rodada(e);
  const ganhos = Array(e.n).fill(0);
  const todas: number[] = [];
  for (const i of ativos(e)) {
    if (i === r.dador) continue;
    for (const m of e.marcas[i]) if (m !== null) { ganhos[i] += pontosMarca(r.alvo, m); todas.push(m); }
  }
  ganhos[r.dador] = pontosDador(r.alvo, todas);
  return { ...e, fase: 'revelado', ganhos, pontos: e.pontos.map((v, i) => v + ganhos[i]) };
}

function avancar(e: EstadoCores, de: number): EstadoCores {
  let k = de;
  while (k < e.rodadas.length && e.saiu.includes(e.rodadas[k].dador)) k++;
  return { ...e, atual: k, fase: 'pista1', marcas: vazias(e.n), ganhos: Array(e.n).fill(0) };
}

export const coresMulti: JogoMulti<EstadoCores, AcaoCores, { voltas: string }> = {
  id: 'pistas-cor',
  nome: 'Pistas de Cor',
  versao: 1,
  min: 3,
  max: 10,
  turno: 'simultaneo',
  oculto: true,
  opcoes: [{ id: 'voltas', titulo: 'Quantas vezes cada um dá a dica', valores: [{ id: '1', titulo: '1' }, { id: '2', titulo: '2' }] }],
  opcoesPadrao: { voltas: '1' },
  setup(n, o, semente) {
    const a = criarAleatorio(semente);
    const rodadas: EstadoCores['rodadas'] = [];
    for (let v = 0; v < (o.voltas === '2' ? 2 : 1); v++) for (let d = 0; d < n; d++) rodadas.push({ dador: d, alvo: sortearCasa(a) });
    return { n, rodadas, atual: 0, fase: 'pista1', marcas: vazias(n), ganhos: Array(n).fill(0), pontos: Array(n).fill(0), saiu: [] };
  },
  aplicarAcao(e, j, a) {
    if (e.atual >= e.rodadas.length) return recusar('A partida acabou.');
    if (e.saiu.includes(j)) return recusar('Você saiu desta partida.');
    const r = rodada(e);
    if (a?.tipo === 'dei-dica') {
      if (j !== r.dador) return recusar('Quem dá a dica nesta rodada é outra pessoa.');
      if (e.fase === 'pista1') return { estado: { ...e, fase: 'marca1' } };
      if (e.fase === 'pista2') return { estado: { ...e, fase: 'marca2' } };
      return recusar('Agora é a vez dos palpites.');
    }
    if (a?.tipo === 'marcar') {
      if (e.fase !== 'marca1' && e.fase !== 'marca2') return recusar('Espere a dica.');
      if (j === r.dador) return recusar('Quem deu a dica não marca.');
      if (!casaValida(a.casa)) return recusar('Casa inválida.');
      const k = etapa(e);
      if (e.marcas[j][k] !== null) return recusar('Você já marcou nesta etapa.');
      if (k === 1 && e.marcas[j][0] === a.casa) return recusar('Escolha uma casa diferente da primeira.');
      const marcas = e.marcas.map((m) => [...m] as [number | null, number | null]);
      marcas[j][k] = a.casa;
      return { estado: seguir({ ...e, marcas }) };
    }
    if (a?.tipo === 'proxima') {
      if (e.fase !== 'revelado') return recusar('A rodada ainda não foi revelada.');
      return { estado: avancar(e, e.atual + 1) };
    }
    return recusar('Ação desconhecida.');
  },
  visao: (e) => e,
  vez(e) {
    if (e.atual >= e.rodadas.length) return [];
    if (e.fase === 'pista1' || e.fase === 'pista2' || e.fase === 'revelado') return [rodada(e).dador];
    return faltamMarcar(e);
  },
  fim(e) {
    if (e.atual < e.rodadas.length) return null;
    const quem = ativos(e);
    const max = Math.max(...quem.map((i) => e.pontos[i]));
    const v = quem.filter((i) => e.pontos[i] === max);
    return v.length === quem.length && quem.length > 1 ? { vencedores: [], empate: true, motivo: `Todos com ${max} pontos` } : { vencedores: v, motivo: `${max} pontos` };
  },
  retirar(e, assento) {
    const n = { ...e, saiu: [...e.saiu, assento] };
    if (n.atual < n.rodadas.length && rodada(n).dador === assento) return avancar(n, n.atual + 1);
    return seguir(n);
  },
  jogadasValidas(e, j) {
    if (e.atual >= e.rodadas.length || e.saiu.includes(j)) return [];
    const r = rodada(e);
    if (e.fase === 'pista1' || e.fase === 'pista2') return j === r.dador ? [{ tipo: 'dei-dica' }] : [];
    if (e.fase === 'revelado') return j === r.dador ? [{ tipo: 'proxima' }] : [];
    if (!faltamMarcar(e).includes(j)) return [];
    const primeira = e.marcas[j][0];
    return [{ tipo: 'marcar', casa: primeira === 0 ? 1 : 0 }, { tipo: 'marcar', casa: r.alvo === primeira ? (r.alvo + 1) % 280 : r.alvo }];
  },
};
