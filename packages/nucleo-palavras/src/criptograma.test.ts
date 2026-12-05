import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { gerarCodigo, letraDoSimbolo, letrasDa, lerFrases, novoCripto, palpite, resultado } from './criptograma/index.ts';

const frases = lerFrases('Quem espera sempre alcança.|\nAo vencedor, as batatas.|Machado de Assis\nUma andorinha só não faz verão, mas ajuda a anunciar a primavera inteira.|');

describe('criptograma', () => {
  it('códigos: permutação sem ponto fixo, números distintos, César com deslocamento', () => {
    const r = criarAleatorio('c');
    const l = gerarCodigo('letras', r);
    expect(new Set(Object.values(l)).size).toBe(26);
    expect(Object.entries(l).some(([a, b]) => a === b)).toBe(false);
    const n = gerarCodigo('numeros', r);
    expect(new Set(Object.values(n)).size).toBe(26);
    const c = gerarCodigo('cesar', r);
    const k = (c.a.charCodeAt(0) - 97 + 26) % 26;
    expect((c.z.charCodeAt(0) - 97 + 26) % 26).toBe((25 + k) % 26);
  });

  it('acento não conta e o fácil revela parte das letras', () => {
    const e = novoCripto(frases, 'facil', 'numeros', criarAleatorio('a'));
    expect(['Quem espera sempre alcança.', 'Ao vencedor, as batatas.']).toContain(e.texto);
    expect(letrasDa('Alcança').sort()).toEqual(['a', 'c', 'l', 'n']);
    expect(e.descobertas.length).toBe(Math.round(letrasDa(e.texto).length * 0.4));
    expect(novoCripto(frases, 'dificil', 'letras', criarAleatorio('a')).descobertas).toEqual([]);
  });

  it('palpites: certo revela, errado conta erro, três erros acabam', () => {
    let e = novoCripto(frases, 'medio', 'letras', criarAleatorio('b'));
    e = { ...e, descobertas: [] };
    const simA = e.codigo.a;
    const r1 = palpite(e, simA, 'a');
    expect(r1.certo).toBe(true);
    expect(r1.estado.descobertas).toEqual(['a']);
    let x = r1.estado;
    const simB = e.codigo[letrasDa(e.texto).find((l) => l !== 'a' && l !== 'z')!];
    for (let k = 0; k < 3; k++) x = palpite(x, simB, 'z').estado;
    expect(resultado(x)).toBe('derrota');
    expect(letraDoSimbolo(e, simA)).toBe('a');
  });

  it('resolve quando todas as letras aparecem', () => {
    let e = novoCripto(frases, 'facil', 'cesar', criarAleatorio('d'));
    for (const l of letrasDa(e.texto)) e = palpite(e, e.codigo[l], l).estado;
    expect(resultado(e)).toBe('vitoria');
    expect(e.erros).toBe(0);
  });
});
