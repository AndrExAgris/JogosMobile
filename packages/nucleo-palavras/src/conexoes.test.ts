import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { QUEBRA_CABECAS, enviar, novoConexoes, venceu, perdeu } from './conexoes/index.ts';
import categoriasTxt from '../../../tools/dados/conexoes/categorias.txt?raw';

describe('Conexões', () => {
  it('banco com 16 palavras distintas por quebra-cabeça', () => {
    expect(QUEBRA_CABECAS.length).toBeGreaterThanOrEqual(100);
    for (const q of QUEBRA_CABECAS) {
      expect(q.length).toBe(4);
      expect(new Set(q.flatMap((g) => g.palavras)).size).toBe(16);
      expect(q.map((g) => g.cor)).toEqual([1, 2, 3, 4]);
    }
  });
  it('acerto, falta uma, repetido e derrota', () => {
    let e = novoConexoes(criarAleatorio('a'), 0);
    const [g1, g2] = e.grupos;
    let r = enviar(e, g1.palavras);
    expect(r.resposta).toBe('certo');
    e = r.estado;
    const quase = [...g2.palavras.slice(0, 3), e.grupos[2].palavras[0]];
    r = enviar(e, quase);
    expect(r.resposta).toBe('falta-uma');
    expect(enviar(r.estado, quase).resposta).toBe('repetido');
    e = r.estado;
    for (const g of e.grupos.slice(1)) e = enviar(e, g.palavras).estado;
    expect(venceu(e)).toBe(true);
    let f = novoConexoes(criarAleatorio('b'), 1);
    const m = f.grupos;
    for (let k = 0; k < 4; k++) f = enviar(f, [m[0].palavras[0], m[1].palavras[0], m[2].palavras[k], m[3].palavras[k]]).estado;
    expect(perdeu(f)).toBe(true);
  });
});

describe('Conexões: banco conferido com as categorias', () => {
  // As listas ficam em tools/dados/conexoes/categorias.txt; "palavra?" cabe só em parte e não pode ser resposta.
  const linhas = categoriasTxt
    .split('\n').filter((l) => l.trim() && !l.startsWith('#'));
  const categorias = new Map<string, Set<string>>();
  for (let i = 0; i < linhas.length; i += 2) {
    const nome = linhas[i].split('|')[1];
    categorias.set(nome, new Set(linhas[i + 1].split(',').map((w) => w.trim()).filter((w) => w && !w.endsWith('?'))));
  }

  it('cada grupo é de uma categoria que existe, só com palavras certas dela, e os níveis sobem', () => {
    for (const q of QUEBRA_CABECAS) {
      for (const g of q) {
        const certas = categorias.get(g.nome);
        expect(certas, g.nome).toBeDefined();
        for (const w of g.palavras) expect(certas!.has(w), `${w} em ${g.nome}`).toBe(true);
      }
      const niveis = q.map((g) => Number(linhas.find((l) => l.split('|')[1] === g.nome)!.split('|')[0]));
      expect([...niveis].sort()).toEqual(niveis);
    }
  });

  // Todas as palavras de cada categoria, inclusive as com "?" (que cabem só em parte), sem acento.
  const norm = (w: string) => w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const listas = new Map<string, Set<string>>();
  for (let i = 0; i < linhas.length; i += 2) {
    listas.set(linhas[i].split('|')[1], new Set(linhas[i + 1].split(',').map((w) => norm(w.replace(/\?\s*$/, ''))).filter(Boolean)));
  }

  it('todo quebra-cabeça tem um par de categorias parecidas, com palavras de uma que caberiam na outra', () => {
    for (const q of QUEBRA_CABECAS) {
      let achou = false;
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
        const a = listas.get(q[i].nome)!, b = listas.get(q[j].nome)!;
        const comuns = [...a].filter((w) => b.has(w)).length;
        const cruzam = q[i].palavras.filter((w) => b.has(norm(w))).length + q[j].palavras.filter((w) => a.has(norm(w))).length;
        if (comuns >= 2 && cruzam >= 2) achou = true;
      }
      expect(achou, q.map((g) => g.nome).join(' / ')).toBe(true);
    }
  });

  it('cada palavra tem um único grupo certo: só uma divisão das 16 em 4 categorias da lista', () => {
    // Pelas listas (com as palavras "?"): as regras de jogo de palavras só aumentam as divisões possíveis,
    // e o gerador (tools/dados/conexoes.mjs) já confere com elas; aqui basta não haver uma segunda pelas listas.
    for (const q of QUEBRA_CABECAS) {
      const ws = q.flatMap((g) => g.palavras).map(norm);
      const grupos = new Set<number>();
      for (const conj of listas.values()) {
        const dentro = ws.map((w, i) => (conj.has(w) ? i : -1)).filter((i) => i >= 0);
        for (let a = 0; a < dentro.length; a++) for (let b = a + 1; b < dentro.length; b++)
          for (let c = b + 1; c < dentro.length; c++) for (let d = c + 1; d < dentro.length; d++)
            grupos.add((1 << dentro[a]) | (1 << dentro[b]) | (1 << dentro[c]) | (1 << dentro[d]));
      }
      const lista = [...grupos];
      let n = 0;
      const busca = (usado: number) => {
        if (n > 1) return;
        if (usado === 0xffff) { n++; return; }
        let p = 0; while (usado & (1 << p)) p++;
        for (const g of lista) if (g & (1 << p) && !(g & usado)) busca(usado | g);
      };
      busca(0);
      expect(n, q.map((g) => g.nome).join(' / ')).toBe(1);
    }
  });

  it('sem quebra-cabeça repetido', () => {
    const chaves = QUEBRA_CABECAS.map((q) => q.map((g) => [...g.palavras].sort().join(',')).sort().join('|'));
    expect(new Set(chaves).size).toBe(chaves.length);
  });
});
