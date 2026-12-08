import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { base, deslocamento, gerarCodigo, letraDoSimbolo, letrasDa, lerFrases, novoCripto, palpite, resultado } from './criptograma/index.ts';

const frases = lerFrases('Quem espera sempre alcança.|\nAo vencedor, as batatas.|Machado de Assis\nUma andorinha só não faz verão, mas ajuda a anunciar a primavera inteira.|');

describe('criptograma', () => {
  it('códigos: números distintos, César com deslocamento', () => {
    const r = criarAleatorio('c');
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
    expect(novoCripto(frases, 'dificil', 'numeros', criarAleatorio('a')).descobertas).toEqual([]);
  });

  it('palpites: certo revela, errado conta erro, três erros acabam', () => {
    let e = novoCripto(frases, 'medio', 'numeros', criarAleatorio('b'));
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

  it('César: cada letra da frase mostrada anda o mesmo tanto, e a resposta bate', () => {
    for (let k = 0; k < 40; k++) {
      const e = novoCripto(frases, 'medio', 'cesar', criarAleatorio(`cesar-${k}`));
      const d = deslocamento(e)!;
      expect(d).toBeGreaterThanOrEqual(3);
      for (const c of e.texto) {
        const b = base(c);
        if (!b) continue;
        const sim = e.codigo[b];
        expect((sim.charCodeAt(0) - b.charCodeAt(0) + 26) % 26).toBe(d);
        expect(letraDoSimbolo(e, sim)).toBe(b);
        expect(palpite({ ...e, descobertas: [] }, sim, b).certo).toBe(true);
      }
    }
  });
});
