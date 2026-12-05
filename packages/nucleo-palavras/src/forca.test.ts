import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { MAX_ERROS, acertou, chutar, erros, fim, mascara, novaForca, palavraValida, sortearForca } from './forca/index.ts';

describe('forca', () => {
  it('acento não conta e o hífen fica à mostra', () => {
    let e = novaForca('Cachorro-quente', 'Comidas');
    expect(mascara(e).filter((m) => m.visivel).map((m) => m.c)).toEqual(['-']);
    for (const l of 'cahorquent') e = chutar(e, l);
    expect(acertou(e)).toBe(true);
    let p = novaForca('Pão de Açúcar', 'Lugares');
    for (const l of 'paodecur') p = chutar(p, l);
    expect(fim(p)).toBe('vitoria');
    expect(erros(p)).toBe(0);
  });

  it('seis erros enforcam e letra repetida não conta', () => {
    let e = novaForca('Gato', null);
    for (const l of 'bbcdefhij') e = chutar(e, l);
    expect(erros(e)).toBe(MAX_ERROS);
    expect(fim(e)).toBe('derrota');
    expect(e.tentadas.length).toBe(MAX_ERROS);
  });

  it('valida a palavra escrita por outra pessoa', () => {
    expect(palavraValida('Abacaxi')).toBe(true);
    expect(palavraValida('ab')).toBe(false);
    expect(palavraValida('casa123')).toBe(false);
    expect(palavraValida('aaa')).toBe(false);
  });

  it('níveis: fácil revela a primeira letra; difícil sem tema e com palavras longas', () => {
    const banco = [{ palavra: 'Gato', tema: 'Animais' }, { palavra: 'Hipopótamo', tema: 'Animais' }];
    const f = sortearForca(banco, 'facil', criarAleatorio('a'));
    expect(f.palavra).toBe('Gato');
    expect(f.tentadas).toEqual(['g']);
    const d = sortearForca(banco, 'dificil', criarAleatorio('a'));
    expect(d.palavra).toBe('Hipopótamo');
    expect(d.tema).toBeNull();
  });
});
