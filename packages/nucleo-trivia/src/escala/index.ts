/*
 * Termômetro e Dois Eixos (13/12/2026): jogos de dica numa escala, inspirados no Wavelength.
 *  - Termômetro: uma escala de 0 a 1 entre dois extremos; o alvo é uma faixa escondida.
 *    Centro vale 3 pontos, e em volta faixas de 2 e 1 (cada uma com largura FAIXA).
 *  - Dois Eixos: um quadro de 0 a 1 nos dois eixos; o alvo é um ponto com anéis de 3, 2 e 1.
 *  Pontuação 3, 2 e 1 decidida com o André em 14/12/2026 (antes ia até 4).
 * Bancos próprios em data/grupo/escalas.json (tools/dados/escalas.mjs).
 */
import { criarAleatorio, type Aleatorio } from '@ja/contrato';
import dados from '../../../../data/grupo/escalas.json';

export type Par = [string, string];
export interface Eixo { tag: string; menor: string; maior: string }
export interface Dominio { id: string; nome: string; eixos: Eixo[] }

export const PARES_TERMOMETRO = dados.pares as Par[];
export const DOMINIOS_EIXOS = dados.dominios as Dominio[];

/** Pontos máximos de um palpite. */
export const MAXIMO = 3;
/** Largura de cada faixa de pontos do Ponto Certo (a de 3 pontos inteira; as outras, de cada lado).
 * 15/12/2026: as 5 faixas juntas são 15% da escala (antes 30%, fácil demais). */
export const FAIXA = 0.03;
/** Raios dos anéis de 3, 2 e 1 ponto no Dois Eixos (lado do quadro = 1); 15/12/2026: 3/4 dos de antes. */
export const RAIOS = [0.0525, 0.105, 0.165];

/** Pontos do palpite no Termômetro (0 a 3). */
export function pontosTermometro(alvo: number, palpite: number): number {
  const d = Math.abs(alvo - palpite);
  for (let p = MAXIMO; p >= 1; p--) if (d <= FAIXA / 2 + (MAXIMO - p) * FAIXA) return p;
  return 0;
}

/** Pontos do palpite no Dois Eixos (0 a 3), pela distância ao ponto-alvo. */
export function pontosEixos(alvo: { x: number; y: number }, palpite: { x: number; y: number }): number {
  const d = Math.hypot(alvo.x - palpite.x, alvo.y - palpite.y);
  const k = RAIOS.findIndex((r) => d <= r);
  return k < 0 ? 0 : MAXIMO - k;
}

/** Posição do alvo no Termômetro: longe das pontas o bastante para a faixa de 4 caber inteira. */
export const sortearAlvo = (a: Aleatorio) => 0.03 + a.real() * 0.94;
export const sortearPonto = (a: Aleatorio) => ({ x: 0.06 + a.real() * 0.88, y: 0.06 + a.real() * 0.88 });

/** Um par de extremos, evitando os já usados (índices); sem nenhum novo, recomeça. */
export function sortearPar(a: Aleatorio, usados: number[] = []): number {
  const livres = PARES_TERMOMETRO.map((_, i) => i).filter((i) => !usados.includes(i));
  const lista = livres.length ? livres : PARES_TERMOMETRO.map((_, i) => i);
  return lista[a.inteiro(lista.length)];
}

/**
 * Dimensões que andam juntas (um eixo quase decide o outro): não saem juntas no Dois Eixos.
 * Ex.: comida saudável costuma ser menos gordurosa e menos deliciosa? Não necessariamente, então fica;
 * mas tamanho e força de personagem, ou perigo e fofura de animal, andam juntos demais.
 */
const CORRELATAS: [string, string][] = [
  ['forca', 'coragem'], ['fofura', 'perigo'], ['domestico', 'perigo'], ['domestico', 'raridade'], ['preparo', 'popularidade'],
  ['natureza', 'agito'], ['qualidade', 'fama'], ['publico', 'intensidade'], ['publico', 'seriedade'], ['intensidade', 'seriedade'],
  ['estudo', 'salario'], ['estudo', 'status'], ['status', 'salario'], ['dificuldade', 'esforco'], ['emocao', 'popularidade'],
  ['diversao', 'agito'], ['tamanho', 'barulho'],
];
const ligadas = (a: string, b: string) => CORRELATAS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

export interface SorteioEixos { dominio: string; x: Eixo; y: Eixo }

/** Dois eixos do mesmo domínio (sorteado, ou o pedido), independentes entre si. */
export function sortearEixos(a: Aleatorio, dominio?: string): SorteioEixos {
  const d = DOMINIOS_EIXOS.find((x) => x.id === dominio) ?? DOMINIOS_EIXOS[a.inteiro(DOMINIOS_EIXOS.length)];
  const pares: [Eixo, Eixo][] = [];
  for (const e1 of d.eixos) for (const e2 of d.eixos) if (e1 !== e2 && e1.tag !== e2.tag && !ligadas(e1.tag, e2.tag)) pares.push([e1, e2]);
  const [x, y] = pares[a.inteiro(pares.length)];
  return { dominio: d.nome, x, y };
}

export { criarAleatorio };
