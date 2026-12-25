import { describe, expect, it } from 'vitest';
import { digitar } from './digitar.ts';

describe('digitar numa linha de casas', () => {
  it('escreve na casa do cursor e vai para a próxima vazia, dando a volta', () => {
    expect(digitar('     ', 0, 'a')).toEqual({ atual: 'a    ', cursor: 1 });
    expect(digitar('  cde', 1, 'b')).toEqual({ atual: ' bcde', cursor: 0 });
    expect(digitar(' bcde', 0, 'a')).toEqual({ atual: 'abcde', cursor: 5 });
    expect(digitar('abcde', 5, 'z')).toBeNull();
  });
  it('apaga a casa do cursor ou, vazia, a de trás', () => {
    expect(digitar('abcde', 5, 'apagar')).toEqual({ atual: 'abcd ', cursor: 4 });
    expect(digitar('abc  ', 1, 'apagar')).toEqual({ atual: 'a c  ', cursor: 1 });
    expect(digitar('a c  ', 1, 'apagar')).toEqual({ atual: '  c  ', cursor: 0 });
    expect(digitar('     ', 0, 'apagar')).toBeNull();
  });
});
