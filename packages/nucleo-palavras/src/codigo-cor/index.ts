/*
 * Código da Cor: descobrir o hexadecimal de uma cor (seis dígitos de 0 a F: dois de vermelho, dois de
 * verde e dois de azul) em seis palpites, com o retorno por posição do Termo.
 */
import type { Aleatorio } from '@ja/contrato';

export { marcar, melhoresMarcas, type Marca } from '../marcas.ts';

export const TENTATIVAS = 6;
export const DIGITOS = 6;

export const codigoValido = (c: string): boolean => /^[0-9a-f]{6}$/.test(c);
export const sortearCodigo = (rnd: Aleatorio): string => rnd.inteiro(0x1000000).toString(16).padStart(DIGITOS, '0');
/** Vermelho, verde e azul do código, de 0 a 255. */
export const canais = (c: string): [number, number, number] => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)) as [number, number, number];
export const resultado = (palpites: string[], codigo: string): null | 'vitoria' | 'derrota' =>
  palpites.includes(codigo) ? 'vitoria' : palpites.length >= TENTATIVAS ? 'derrota' : null;
