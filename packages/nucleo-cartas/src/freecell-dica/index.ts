/*
 * Resolvedor do FreeCell para a dica (24/12/2026): busca gulosa que abre primeiro a posição mais promissora
 * (mais cartas nas fundações, menos cartas em cima das próximas que sobem, menos células ocupadas).
 * Não procura o caminho mais curto, só um que termine. As cartas viram letras e as colunas, textos: copiar e
 * comparar posições fica barato.
 */
import { vermelha, type Carta } from '../baralho/index.ts';
import { moverFC, venceuFC, type EstadoFreecell, type LocalFC } from '../freecell/index.ts';

export interface PassoFC { de: LocalFC; para: { tipo: 'celula' | 'coluna' | 'fundacao'; i: number } }

const BASE = 65;
const VAZIA = ' ';
const letra = (n: number, v: number) => String.fromCharCode(BASE + n * 13 + v - 1);
const valor = (c: number) => ((c - BASE) % 13) + 1;
const naipe = (c: number) => Math.floor((c - BASE) / 13);

/** Caminho de jogadas até ganhar, ou null se não achou dentro do limite (não quer dizer que não exista). */
export function resolverFC(e: EstadoFreecell, limite = 120000, prazo = 8000): PassoFC[] | null {
  if (venceuFC(e)) return [];
  const cor = [0, 1, 2, 3].map((n) => vermelha({ n, v: 1, aberta: true }));
  const cod = (c: Carta) => letra(c.n, c.v);
  /** Encaixa a carta `b` em cima da `a`? */
  const encaixa = (a: number, b: number) => valor(a) === valor(b) + 1 && cor[naipe(a)] !== cor[naipe(b)];

  interface No { cols: string[]; cel: string; fund: number[]; pai: number; passo: PassoFC | null }
  const fund0 = [0, 0, 0, 0];
  for (const f of e.fundacoes) if (f.length) fund0[f[0].n] = f.length;
  const nos: No[] = [{ cols: e.colunas.map((c) => c.map(cod).join('')), cel: e.celulas.map((c) => (c ? cod(c) : VAZIA)).join(''), fund: fund0, pai: -1, passo: null }];
  const chave = (n: No) => `${[...n.cols].sort().join('|')}#${[...n.cel].sort().join('')}`;
  const vistos = new Set([chave(nos[0])]);

  const nota = (n: No) => {
    let h = 0;
    for (let s = 0; s < n.fund.length; s++) {
      h += (13 - n.fund[s]) * 4;
      if (n.fund[s] === 13) continue;
      const alvo = letra(s, n.fund[s] + 1);
      for (const c of n.cols) { const p = c.indexOf(alvo); if (p >= 0) { h += (c.length - 1 - p) * 2; break; } }
    }
    for (const c of n.cel) if (c !== VAZIA) h += 2;
    for (const c of n.cols) {
      if (!c) { h -= 3; continue; }
      // Carta em cima de uma menor terá de sair antes dela.
      let menor = 99;
      for (let k = 0; k < c.length; k++) { const v = valor(c.charCodeAt(k)); if (v > menor) h += 1; else menor = v; }
    }
    return Math.max(0, h);
  };
  const baldes: number[][] = [];
  const por = (i: number) => { const h = nota(nos[i]); (baldes[h] ??= []).push(i); };
  por(0);

  const caminho = (i: number) => {
    const r: PassoFC[] = [];
    for (let k = i; nos[k].passo; k = nos[k].pai) r.push(nos[k].passo!);
    return r.reverse();
  };
  const fim = Date.now() + prazo;
  for (let abertos = 0; nos.length < limite; abertos++) {
    if ((abertos & 255) === 0 && Date.now() > fim) return null;
    const h = baldes.findIndex((b) => b?.length);
    if (h < 0) return null;
    const i = baldes[h].pop()!, n = nos[i];
    const novo = (cols: string[], cel: string, fund: number[], passo: PassoFC): boolean => {
      const no: No = { cols, cel, fund, pai: i, passo };
      const k = chave(no);
      if (vistos.has(k)) return false;
      vistos.add(k);
      nos.push(no);
      if (fund.every((f) => f === 13)) return true;
      por(nos.length - 1);
      return false;
    };
    const troca = (cols: string[], a: number, va: string, b = -1, vb = '') => cols.map((c, k) => (k === a ? va : k === b ? vb : c));
    const livres = [...n.cel].filter((c) => c === VAZIA).length;
    const colVazia = n.cols.indexOf('');
    const vazias = n.cols.filter((c) => !c).length;
    const lugar = n.cel.indexOf(VAZIA);
    // Cartas das células.
    for (let k = 0; k < 4; k++) {
      if (n.cel[k] === VAZIA) continue;
      const c = n.cel.charCodeAt(k), s = naipe(c), cel = n.cel.slice(0, k) + VAZIA + n.cel.slice(k + 1);
      const de: LocalFC = { tipo: 'celula', i: k };
      if (n.fund[s] === valor(c) - 1 && novo(n.cols, cel, n.fund.map((f, j) => (j === s ? f + 1 : f)), { de, para: { tipo: 'fundacao', i: 0 } })) return caminho(nos.length - 1);
      for (let d = 0; d < 8; d++) {
        const col = n.cols[d];
        if (col ? encaixa(col.charCodeAt(col.length - 1), c) : d === colVazia) novo(troca(n.cols, d, col + n.cel[k]), cel, n.fund, { de, para: { tipo: 'coluna', i: d } });
      }
    }
    // Cartas das colunas.
    for (let o = 0; o < 8; o++) {
      const col = n.cols[o];
      if (!col) continue;
      const topo = col.length - 1, c = col.charCodeAt(topo), s = naipe(c);
      const de: LocalFC = { tipo: 'coluna', i: o, k: topo };
      if (n.fund[s] === valor(c) - 1 && novo(troca(n.cols, o, col.slice(0, topo)), n.cel, n.fund.map((f, j) => (j === s ? f + 1 : f)), { de, para: { tipo: 'fundacao', i: 0 } })) return caminho(nos.length - 1);
      if (lugar >= 0) novo(troca(n.cols, o, col.slice(0, topo)), n.cel.slice(0, lugar) + col[topo] + n.cel.slice(lugar + 1), n.fund, { de, para: { tipo: 'celula', i: lugar } });
      for (let k = topo; k >= 0; k--) {
        if (k < topo && !encaixa(col.charCodeAt(k), col.charCodeAt(k + 1))) break;
        const quantas = topo - k + 1;
        for (let d = 0; d < 8; d++) {
          if (d === o) continue;
          const alvo = n.cols[d];
          // Coluna inteira para outra vazia não muda nada.
          if (alvo ? !encaixa(alvo.charCodeAt(alvo.length - 1), col.charCodeAt(k)) : d !== colVazia || k === 0) continue;
          if (quantas > (livres + 1) * 2 ** Math.max(0, vazias - (alvo ? 0 : 1))) continue;
          novo(troca(n.cols, o, col.slice(0, k), d, alvo + col.slice(k)), n.cel, n.fund, { de: { tipo: 'coluna', i: o, k }, para: { tipo: 'coluna', i: d } });
        }
      }
    }
  }
  return null;
}

/** Aplica um passo do resolvedor (que não escolhe em qual fundação vazia o Ás entra). */
export function aplicarPassoFC(e: EstadoFreecell, p: PassoFC): { estado: EstadoFreecell; para: PassoFC['para'] } | null {
  for (const i of p.para.tipo === 'fundacao' ? [0, 1, 2, 3] : [p.para.i]) {
    const para = { ...p.para, i }, estado = moverFC(e, p.de, para);
    if (estado) return { estado, para };
  }
  return null;
}
