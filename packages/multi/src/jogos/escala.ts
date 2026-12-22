/*
 * Termômetro e Dois Eixos no multiplayer (13/12/2026). Cada rodada tem quem dá a dica (rodízio pela ordem
 * dos assentos): só o celular dele mostra o alvo. Ele diz a dica em voz alta e toca em "Dei a dica"; cada um
 * dos outros marca o palpite no próprio celular. Quando todos marcaram, o alvo aparece: cada um ganha os
 * pontos do próprio palpite (3 a 0) e quem deu a dica ganha a média dos palpites (arredondada para cima).
 * Ao fim das rodadas (uma ou duas voltas), vence quem somou mais.
 */
import { criarAleatorio } from '@ja/contrato';
import { PARES_TERMOMETRO, pontosEixos, pontosTermometro, sortearAlvo, sortearEixos, sortearPar, sortearPonto, type SorteioEixos } from '@ja/nucleo-trivia/escala';
import { recusar, type JogoMulti } from '../contrato.ts';

export type Ponto = { x: number; y: number };
export interface RodadaEscala {
  dador: number;
  /** Termômetro: [esquerda, direita] (vazios no modo livre). */
  par?: [string, string];
  eixos?: SorteioEixos | null;
  alvo: number | Ponto;
}

export interface EstadoEscala {
  tipo: 'termometro' | 'eixos';
  n: number;
  rodadas: RodadaEscala[];
  atual: number;
  fase: 'dica' | 'palpite' | 'revelado';
  palpites: (number | Ponto | null)[];
  /** Pontos da rodada atual, depois de revelada. */
  ganhos: number[];
  pontos: number[];
  saiu: number[];
}

export type AcaoEscala = { tipo: 'dei-dica' } | { tipo: 'palpite'; valor: number | Ponto } | { tipo: 'proxima' };

const ativos = (e: EstadoEscala) => Array.from({ length: e.n }, (_, i) => i).filter((i) => !e.saiu.includes(i));
const rodada = (e: EstadoEscala) => e.rodadas[e.atual];

function revelarSePronto(e: EstadoEscala): EstadoEscala {
  const r = rodada(e);
  const quem = ativos(e).filter((i) => i !== r.dador);
  if (e.fase !== 'palpite' || !quem.every((i) => e.palpites[i] !== null)) return e;
  const ganhos = Array(e.n).fill(0);
  for (const i of quem) {
    const p = e.palpites[i]!;
    ganhos[i] = e.tipo === 'termometro' ? pontosTermometro(r.alvo as number, p as number) : pontosEixos(r.alvo as Ponto, p as Ponto);
  }
  ganhos[r.dador] = quem.length ? Math.ceil(quem.reduce((t, i) => t + ganhos[i], 0) / quem.length) : 0;
  return { ...e, fase: 'revelado', ganhos, pontos: e.pontos.map((v, i) => v + ganhos[i]) };
}

/** Pula rodadas de quem saiu. */
function avancar(e: EstadoEscala, de: number): EstadoEscala {
  let k = de;
  while (k < e.rodadas.length && e.saiu.includes(e.rodadas[k].dador)) k++;
  return { ...e, atual: k, fase: 'dica', palpites: Array(e.n).fill(null), ganhos: Array(e.n).fill(0) };
}

const valido = (tipo: EstadoEscala['tipo'], v: unknown): boolean => {
  const ok = (x: unknown) => typeof x === 'number' && x >= 0 && x <= 1;
  return tipo === 'termometro' ? ok(v) : !!v && typeof v === 'object' && ok((v as Ponto).x) && ok((v as Ponto).y);
};

function criar(tipo: EstadoEscala['tipo']): JogoMulti<EstadoEscala, AcaoEscala, { modo: string; voltas: string }> {
  return {
    id: tipo === 'termometro' ? 'termometro' : 'dois-eixos',
    nome: tipo === 'termometro' ? 'Ponto Certo' : 'Dois Eixos',
    versao: 1,
    min: 2,
    max: 8,
    turno: 'simultaneo',
    oculto: true,
    opcoes: [
      { id: 'modo', titulo: 'Modo', valores: [{ id: 'frases', titulo: tipo === 'termometro' ? 'Com frases' : 'Com eixos' }, { id: 'livre', titulo: 'Livre (vocês inventam o tema)' }] },
      { id: 'voltas', titulo: 'Quantas vezes cada um dá a dica', valores: [{ id: '1', titulo: '1' }, { id: '2', titulo: '2' }] },
    ],
    opcoesPadrao: { modo: 'frases', voltas: '1' },
    setup(n, o, semente) {
      const a = criarAleatorio(semente);
      const voltas = o.voltas === '2' ? 2 : 1;
      const rodadas: RodadaEscala[] = [];
      const usados: number[] = [];
      for (let v = 0; v < voltas; v++) for (let d = 0; d < n; d++) {
        if (tipo === 'termometro') {
          const k = sortearPar(a, usados);
          usados.push(k);
          rodadas.push({ dador: d, par: o.modo === 'livre' ? ['', ''] : PARES_TERMOMETRO[k], alvo: sortearAlvo(a) });
        } else {
          rodadas.push({ dador: d, eixos: o.modo === 'livre' ? null : sortearEixos(a), alvo: sortearPonto(a) });
        }
      }
      return { tipo, n, rodadas, atual: 0, fase: 'dica', palpites: Array(n).fill(null), ganhos: Array(n).fill(0), pontos: Array(n).fill(0), saiu: [] };
    },
    aplicarAcao(e, j, a) {
      if (e.atual >= e.rodadas.length) return recusar('A partida acabou.');
      if (e.saiu.includes(j)) return recusar('Você saiu desta partida.');
      const r = rodada(e);
      if (a?.tipo === 'dei-dica') {
        if (e.fase !== 'dica') return recusar('A dica já foi dada.');
        if (j !== r.dador) return recusar('Quem dá a dica nesta rodada é outra pessoa.');
        return { estado: { ...e, fase: 'palpite' } };
      }
      if (a?.tipo === 'palpite') {
        if (e.fase !== 'palpite') return recusar(e.fase === 'dica' ? 'Espere a dica.' : 'A rodada já foi revelada.');
        if (j === r.dador) return recusar('Quem deu a dica não dá palpite.');
        if (!valido(e.tipo, a.valor)) return recusar('Palpite inválido.');
        const palpites = e.palpites.slice();
        palpites[j] = a.valor;
        return { estado: revelarSePronto({ ...e, palpites }) };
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
      const r = rodada(e);
      if (e.fase === 'dica') return [r.dador];
      if (e.fase === 'palpite') return ativos(e).filter((i) => i !== r.dador && e.palpites[i] === null);
      return [r.dador];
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
      return revelarSePronto(n);
    },
    jogadasValidas(e, j) {
      if (e.atual >= e.rodadas.length || e.saiu.includes(j)) return [];
      const r = rodada(e);
      if (e.fase === 'dica') return j === r.dador ? [{ tipo: 'dei-dica' }] : [];
      if (e.fase === 'palpite') return j !== r.dador && e.palpites[j] === null ? [{ tipo: 'palpite', valor: e.tipo === 'termometro' ? 0.5 : { x: 0.5, y: 0.5 } }] : [];
      return j === r.dador ? [{ tipo: 'proxima' }] : [];
    },
  };
}

export const termometroMulti = criar('termometro');
export const doisEixosMulti = criar('eixos');