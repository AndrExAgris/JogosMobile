import { describe, expect, it } from 'vitest';
import { nomePedido, respostasCanto, florAPedir, CARTA_ESCONDIDA, VARIANTES, aplicarTruco, baralhoEspanhol, cantosPossiveis, forca, jogadaTruco, jogadasTruco, manilhaDa, novoTruco, vencedorDaMao, vezTruco, visaoTruco, pontosEnvido, pontosFlor, podePedir, type CartaTruco, type EstadoTruco, type NivelTruco } from './truco/index.ts';

const aplicar = (e: EstadoTruco, s: number, a: Parameters<typeof aplicarTruco>[2]) => {
  const r = aplicarTruco(e, s, a);
  if (typeof r === 'string') throw new Error(r);
  return r;
};

describe('truco', () => {
  it('baralho de 40 cartas, sem 8 e 9', () => {
    const b = baralhoEspanhol();
    expect(b).toHaveLength(40);
    expect(b.some((c) => c.v === 8 || c.v === 9)).toBe(false);
  });

  it('manilha é a seguinte da vira; paus > copas > espadas > ouros', () => {
    expect(manilhaDa({ n: 'oros', v: 7 })).toBe(10);
    expect(manilhaDa({ n: 'oros', v: 12 })).toBe(1);
    expect(manilhaDa({ n: 'oros', v: 3 })).toBe(4);
    const m = 4;
    expect(forca({ n: 'bastos', v: 4 }, m)).toBeGreaterThan(forca({ n: 'copas', v: 4 }, m));
    expect(forca({ n: 'copas', v: 4 }, m)).toBeGreaterThan(forca({ n: 'espadas', v: 4 }, m));
    expect(forca({ n: 'espadas', v: 4 }, m)).toBeGreaterThan(forca({ n: 'oros', v: 4 }, m));
    expect(forca({ n: 'oros', v: 4 }, m)).toBeGreaterThan(forca({ n: 'bastos', v: 3 }, m));
    expect(forca({ n: 'oros', v: 3 }, 5)).toBe(forca({ n: 'copas', v: 3 }, 5));
  });

  it('vencedor da mão pelas rodadas, com as regras de empate', () => {
    expect(vencedorDaMao([0])).toBeUndefined();
    expect(vencedorDaMao([0, 0])).toBe(0);
    expect(vencedorDaMao([-1, 1])).toBe(1);
    expect(vencedorDaMao([0, -1])).toBe(0);
    expect(vencedorDaMao([-1, -1])).toBeUndefined();
    expect(vencedorDaMao([0, 1])).toBeUndefined();
    expect(vencedorDaMao([0, 1, 1])).toBe(1);
    expect(vencedorDaMao([0, 1, -1])).toBe(0);
    expect(vencedorDaMao([-1, -1, 1])).toBe(1);
    expect(vencedorDaMao([-1, -1, -1])).toBeNull();
  });

  it('truco: correr dá o valor anterior; aceitar vale 3; aumentar devolve o pedido', () => {
    let e = novoTruco(2, 'pedido');
    e = aplicar(e, 0, { tipo: 'truco' });
    expect(vezTruco(e)).toBe(1);
    const corrido = aplicar(e, 1, { tipo: 'correr' });
    expect(corrido.pontos).toEqual([1, 0]);
    e = aplicar(e, 1, { tipo: 'aumentar' });
    expect(e.valor).toBe(3);
    expect(e.pedido).toMatchObject({ de: 1, valor: 6, responde: 0 });
    e = aplicar(e, 0, { tipo: 'aceitar' });
    expect(e.valor).toBe(6);
    expect(vezTruco(e)).toBe(0);
    // Quem aumentou por último não pede de novo.
    expect(jogadasTruco(e, 0).some((a) => a.tipo === 'truco')).toBe(true);
    expect(e.ultimoPedido).toBe(1);
  });

  it('mão de onze: correr dá 1 ao outro; jogar vale 3 e sem truco', () => {
    let e = novoTruco(2, 'onze');
    e = { ...e, pontos: [11, 4] };
    e = { ...novoTrucoCom(e) };
    expect(e.onze).toEqual({ time: 0 });
    expect(aplicar(e, e.vez, { tipo: 'onze', joga: false }).pontos).toEqual([11, 5]);
    const j = aplicar(e, e.vez, { tipo: 'onze', joga: true });
    expect(j.valor).toBe(3);
    expect(jogadasTruco(j, j.vez).some((a) => a.tipo === 'truco')).toBe(false);
  });

  it('partidas inteiras entre computadores, de 2 e de 4, chegam a 12', () => {
    for (const n of [2, 4] as const) {
      for (const nivel of ['facil', 'medio', 'dificil'] as NivelTruco[]) {
        let e = novoTruco(n, `bots-${n}-${nivel}`);
        let passos = 0;
        while (e.vencedor === null && passos < 5000) {
          const s = vezTruco(e)!;
          e = aplicar(e, s, jogadaTruco(e, s, nivel, (passos * 0.37) % 1));
          passos++;
        }
        expect(e.vencedor).not.toBeNull();
        expect(Math.max(...e.pontos)).toBe(12);
      }
    }
  });
});

describe('carta coberta', () => {
  it('não vale na primeira rodada, perde para qualquer aberta e fica escondida dos outros', () => {
    let e = novoTruco(2, 'coberta');
    const a = e.vez;
    expect(typeof aplicarTruco(e, a, { tipo: 'jogar', carta: e.maos[a][0], coberta: true })).toBe('string');
    // Primeira rodada normal.
    e = aplicar(e, a, { tipo: 'jogar', carta: e.maos[a][0] });
    e = aplicar(e, e.vez, { tipo: 'jogar', carta: e.maos[e.vez][0] });
    if (e.rodadas.length !== 1) return; // a mão acabou (não acontece na primeira rodada)
    const quem = e.vez, outro = 1 - quem;
    const cob = e.maos[quem][0];
    e = aplicar(e, quem, { tipo: 'jogar', carta: cob, coberta: true });
    const v = visaoTruco(e, outro);
    expect(v.mesa[0].carta).toEqual(CARTA_ESCONDIDA);
    expect(visaoTruco(e, quem).mesa[0].carta).toEqual(cob);
    e = aplicar(e, outro, { tipo: 'jogar', carta: e.maos[outro][0] });
    expect(e.jogadas[1].length === 2 ? e.rodadas[1] : e.ultimaMao!.jogadas[1].length).toBeDefined();
    // Quem jogou aberta levou a rodada.
    const rodada = e.rodadas[1] ?? null;
    if (rodada !== null) expect(rodada).toBe(outro % 2);
  });
});

/** Dá uma mão nova a partir dos pontos de `e` (força a mão de onze no teste). */
function novoTrucoCom(e: EstadoTruco): EstadoTruco {
  // Corre do truco para fechar a mão: os pontos mudam, então ajusta antes.
  const base = { ...e, pontos: [e.pontos[0] - 1, e.pontos[1]] as [number, number] };
  const t = aplicar(base, base.vez, { tipo: 'truco' });
  return aplicar(t, t.pedido!.responde, { tipo: 'correr' });
}

const carta = (t: string): CartaTruco => ({ n: ({ o: 'oros', c: 'copas', e: 'espadas', b: 'bastos' } as const)[t.slice(-1) as 'o'], v: Number(t.slice(0, -1)) });
const cartas = (t: string) => t.split(' ').map(carta);
/** Partida de 2 com as mãos dadas; o assento 0 é o mão. */
const mesa = (variante: 'mineiro' | 'gauderio', a: string, b: string, extra: Partial<EstadoTruco> = {}): EstadoTruco => ({ ...novoTruco(2, 'm', variante), maos: [cartas(a), cartas(b)], ...extra });
const jogar = (e: EstadoTruco, s: number, c: string) => aplicar(e, s, { tipo: 'jogar', carta: carta(c) });

describe('truco mineiro', () => {
  it('manilhas fixas: 4 de paus, 7 de copas, Ás de espadas e 7 de ouros', () => {
    const f = (t: string) => forca(carta(t), 0, 'mineiro');
    const ordem = ['4b', '7c', '1e', '7o', '3o', '2e', '1o', '12b', '11b', '10b', '7e', '6o', '5o', '4o'].map(f);
    expect([...ordem].sort((x, y) => y - x)).toEqual(ordem);
    expect(new Set(ordem).size).toBe(ordem.length);
  });

  it('a mão vale 2 e os pedidos 4, 6, 10 e 12; correr dá o valor anterior', () => {
    let e = novoTruco(2, 'x', 'mineiro');
    expect(e).toMatchObject({ valor: 2, vira: null });
    e = aplicar(e, 0, { tipo: 'truco' });
    expect(aplicar(e, 1, { tipo: 'correr' }).pontos).toEqual([2, 0]);
    e = aplicar(e, 1, { tipo: 'aumentar' });
    expect(aplicar(e, 0, { tipo: 'correr' }).pontos).toEqual([0, 4]);
    e = aplicar(e, 0, { tipo: 'aumentar' });
    expect([e.pedido!.valor, nomePedido(e, e.pedido!.valor)]).toEqual([10, 'Dez']);
    expect(aplicar(e, 1, { tipo: 'correr' }).pontos).toEqual([6, 0]);
    e = aplicar(e, 1, { tipo: 'aumentar' });
    expect([e.pedido!.valor, nomePedido(e, 12)]).toEqual([12, 'Doze']);
    expect(typeof aplicarTruco(e, 0, { tipo: 'aumentar' })).toBe('string');
  });

  it('mão guardada antes da 0.37, com o seis valendo 8, segue até o fim', () => {
    const e: EstadoTruco = { ...novoTruco(2, 'x', 'mineiro'), valor: 8, ultimoPedido: 1 };
    expect(nomePedido(e, 8)).toBe('Seis');
    const p = aplicar(e, 0, { tipo: 'truco' });
    expect(p.pedido!.valor).toBe(10);
    expect(aplicar(p, 1, { tipo: 'correr' }).pontos).toEqual([8, 0]);
  });

  const ate = (p: [number, number]) => {
    const e = aplicar({ ...novoTruco(2, 'dez', 'mineiro'), pontos: [p[0] - 2, p[1]] }, 0, { tipo: 'truco' });
    return aplicar(e, 1, { tipo: 'correr' });
  };
  it('mão de dez: jogar vale 4 sem truco, correr dá 2', () => {
    const e = ate([10, 6]);
    expect(e.onze).toEqual({ time: 0 });
    expect(aplicar(e, e.vez, { tipo: 'onze', joga: false }).pontos).toEqual([10, 8]);
    const j = aplicar(e, e.vez, { tipo: 'onze', joga: true });
    expect(j.valor).toBe(4);
    expect(podePedir(j, j.vez)).toBe(false);
  });

  it('mão de ferro: ninguém vê as cartas e joga-se pela posição', () => {
    const e = ate([10, 10]);
    expect(e).toMatchObject({ ferro: true, onze: null });
    expect(visaoTruco(e, 0).maos).toEqual([3, 3]);
    expect(typeof aplicarTruco(e, e.vez, { tipo: 'jogar', carta: e.maos[e.vez][0] })).toBe('string');
    const n = aplicar(e, e.vez, { tipo: 'cega', indice: 1 });
    expect(n.mesa[0].carta).toEqual(e.maos[e.vez][1]);
    expect(typeof aplicarTruco(n, n.vez, { tipo: 'cega', indice: 5 })).toBe('string');
  });
});

describe('truco gaudério', () => {
  it('ordem das cartas', () => {
    const f = (t: string) => forca(carta(t), 0, 'gauderio');
    const ordem = ['1e', '1b', '7e', '7o', '3c', '2c', '1c', '12c', '11c', '10c', '7c', '6c', '5c', '4c'].map(f);
    expect([...ordem].sort((x, y) => y - x)).toEqual(ordem);
    expect(new Set(ordem).size).toBe(ordem.length);
    expect(f('1o')).toBe(f('1c'));
    expect(f('7b')).toBe(f('7c'));
  });

  it('pontos do envido e da flor', () => {
    expect(pontosEnvido(cartas('7c 6c 1e'))).toBe(33);
    expect(pontosEnvido(cartas('5o 10o 3b'))).toBe(25);
    expect(pontosEnvido(cartas('12o 10o 3b'))).toBe(20);
    expect(pontosEnvido(cartas('2o 4c 7e'))).toBe(7);
    expect(pontosEnvido(cartas('12o 10c 11e'))).toBeLessThan(pontosEnvido(cartas('1o 10c 11e')));
    expect(pontosFlor(cartas('7o 6o 5o'))).toBe(38);
    expect(pontosFlor(cartas('10o 11o 12o'))).toBe(20);
  });

  const A = '7c 6c 4e', B = '5o 4o 1b'; // 33 contra 29
  const canto = (e: EstadoTruco, s: number, c: 'envido' | 'real' | 'falta' | 'flor' | 'contraflor' | 'resto') => aplicar(e, s, { tipo: 'canto', canto: c });
  const quero = (e: EstadoTruco, s: number) => aplicar(e, s, { tipo: 'quero' });
  const nao = (e: EstadoTruco, s: number) => aplicar(e, s, { tipo: 'naoQuero' });
  const boa = (e: EstadoTruco, s: number) => aplicar(e, s, { tipo: 'boa' });
  const peco = (e: EstadoTruco, s: number, alvo: number) => aplicar(e, s, { tipo: 'pecoFlor', alvo });
  const quatro = (maos: string[], extra: Partial<EstadoTruco> = {}): EstadoTruco => ({ ...novoTruco(4, 'd', 'gauderio'), maos: maos.map(cartas), ...extra });
  const seguir = (e: EstadoTruco, js: [number, string][]) => js.reduce((x, [s, c]) => jogar(x, s, c), e);

  it('envido: valores aceitos e recusados, e a vez volta para quem ia jogar', () => {
    const e = mesa('gauderio', A, B);
    const env = canto(e, 0, 'envido');
    expect(vezTruco(env)).toBe(1);
    expect(quero(env, 1)).toMatchObject({ pontos: [2, 0], cantoFeito: true, canto: null });
    expect(vezTruco(quero(env, 1))).toBe(0);
    expect(nao(env, 1).pontos).toEqual([1, 0]);
    expect(quero(canto(e, 0, 'real'), 1).pontos).toEqual([3, 0]);
    // Envido, envido, real, em duplas: 7; recusado, 4.
    const sete = canto(canto(canto(quatro([A, B, '1o 2e 3o', '7e 5b 3e']), 0, 'envido'), 1, 'envido'), 0, 'real');
    expect(quero(sete, 1).pontos).toEqual([7, 0]);
    expect(nao(sete, 1).pontos).toEqual([4, 0]);
    // Envido, real, falta: recusado, 5; aceito, no 1 contra 1, seis.
    const cinco = canto(canto(env, 1, 'real'), 0, 'falta');
    expect(nao(cinco, 1).pontos).toEqual([5, 0]);
    expect(quero({ ...cinco, pontos: [3, 10] }, 1).pontos).toEqual([9, 10]);
    expect(cantosPossiveis(canto(e, 0, 'real'), 1)).toEqual(['real', 'falta']);
    expect(quero(canto(canto(e, 0, 'real'), 1, 'real'), 0).pontos).toEqual([6, 0]);
    expect(cantosPossiveis(canto(e, 0, 'falta'), 1)).toEqual([]);
    expect(cantosPossiveis(quero(env, 1), 0)).toEqual([]);
  });

  it('empate no envido fica com o mão, e quem já jogou carta não abre envido', () => {
    const e = mesa('gauderio', '7c 6e 4o', '7o 6b 4c', { pontos: [0, 0] });
    expect(quero(canto(e, 0, 'envido'), 1).pontos).toEqual([2, 0]);
    const n = jogar(mesa('gauderio', A, B), 0, '4e');
    expect(cantosPossiveis(n, 1)).toContain('envido');
    // A carta já jogada continua valendo nos pontos: 7 e 6 de copas, 33.
    const j = jogar(mesa('gauderio', A, B), 0, '7c');
    expect(quero(canto(j, 1, 'envido'), 0).pontos).toEqual([2, 0]);
    expect(cantosPossiveis(jogar(n, 1, '1b'), 1)).toEqual([]);
  });

  it('o envido se resolve antes de responder ao truco, e depois do truco aceito já passou', () => {
    const t = aplicar(mesa('gauderio', A, B), 0, { tipo: 'truco' });
    const env = canto(t, 1, 'envido');
    expect(vezTruco(env)).toBe(0);
    const depois = quero(env, 0);
    expect(depois.pontos).toEqual([2, 0]);
    expect(vezTruco(depois)).toBe(1);
    expect(depois.pedido).toMatchObject({ valor: 2 });
    const aceito = aplicar(t, 1, { tipo: 'aceitar' });
    expect(aceito.valor).toBe(2);
    expect(cantosPossiveis(aceito, 0)).toEqual([]);
  });

  it('flor vale 3, anula o envido e espera o "é boa" do outro; contraflor, 6 ou 4', () => {
    const uma = mesa('gauderio', A, '7o 5o 2o');
    const f1 = canto(canto(uma, 0, 'envido'), 1, 'flor');
    expect(vezTruco(f1)).toBe(0);
    expect(jogadasTruco(f1, 0)).toEqual([{ tipo: 'boa' }]);
    expect(typeof aplicarTruco(f1, 0, { tipo: 'quero' })).toBe('string');
    expect(boa(f1, 0)).toMatchObject({ pontos: [0, 3], cantoFeito: true, canto: null });
    const duas = mesa('gauderio', '7c 6c 1c', '7o 5o 2o'); // 34 em cada
    expect(cantosPossiveis(duas, 0)).toEqual(['flor']);
    const f = canto(duas, 0, 'flor');
    expect(vezTruco(f)).toBe(1);
    expect(nao(f, 1).pontos).toEqual([4, 0]);
    const cf = canto(f, 1, 'contraflor');
    expect(nao(cf, 0).pontos).toEqual([0, 4]);
    expect(quero(cf, 0).pontos).toEqual([6, 0]); // empate: o mão
    expect(nao(canto(f, 1, 'resto'), 0).pontos).toEqual([0, 4]);
  });

  it('flor contra flor: quem cantou primeiro ainda pode aumentar ou deixar assim', () => {
    const f = quero(canto(mesa('gauderio', '7c 6c 1c', '7o 6o 5o'), 0, 'flor'), 1); // 34 contra 38
    expect(vezTruco(f)).toBe(0);
    expect(f.pontos).toEqual([0, 0]);
    expect(respostasCanto(f, 0)).toEqual(['quero']);
    expect(cantosPossiveis(f, 0)).toEqual(['contraflor', 'resto']);
    expect(typeof aplicarTruco(f, 0, { tipo: 'naoQuero' })).toBe('string');
    expect(quero(f, 0)).toMatchObject({ pontos: [0, 6], cantoFeito: true });
    const cf = canto(f, 0, 'contraflor');
    expect(vezTruco(cf)).toBe(1);
    expect(nao(cf, 1).pontos).toEqual([4, 0]);
    expect(quero(cf, 1).pontos).toEqual([0, 6]);
    expect(cantosPossiveis(cf, 1)).toEqual(['resto']);
  });

  it('1 contra 1 (testa): falta envido e contraflor e o resto valem 6; em duplas, o que falta a quem vai na frente', () => {
    const p = { pontos: [2, 15] as [number, number] };
    const resto1 = canto(canto(canto(mesa('gauderio', '7c 6c 1c', '7o 5o 2o', p), 0, 'flor'), 1, 'contraflor'), 0, 'resto');
    expect(nao(resto1, 1).pontos).toEqual([8, 15]);
    expect(quero(resto1, 1).pontos).toEqual([8, 15]);
    const envido1 = mesa('gauderio', A, B, p);
    expect(quero(canto(envido1, 0, 'falta'), 1).pontos).toEqual([8, 15]);
    // A aposta do envido não passa de seis: depois de 4 não cabe outro real, e com 6 na mesa não cabe a falta.
    expect(cantosPossiveis(canto(canto(envido1, 0, 'envido'), 1, 'envido'), 0)).toEqual(['falta']);
    expect(cantosPossiveis(canto(canto(envido1, 0, 'real'), 1, 'real'), 0)).toEqual([]);
    const q = quatro(['7c 6c 1c', '7o 5o 2o', '1o 2e 3o', '7e 5b 3e'], p);
    const resto2 = canto(canto(canto(q, 0, 'flor'), 1, 'contraflor'), 0, 'resto');
    expect(quero(resto2, 1).pontos).toEqual([17, 15]);
    const semFlor = quatro([A, B, '1o 2e 3o', '7e 5b 3e'], p);
    expect(quero(canto(semFlor, 0, 'falta'), 1).pontos).toEqual([11, 15]);
  });

  it('em duplas, cada adversário responde à flor pelas próprias cartas', () => {
    const e = quatro(['7c 6c 1c', '5o 4o 1b', '1o 2e 3o', '7e 5e 3e']);
    const f = canto(e, 0, 'flor');
    expect(vezTruco(f)).toBe(1);
    const g = boa(f, 1);
    expect(vezTruco(g)).toBe(3);
    expect(boa(g, 3)).toMatchObject({ pontos: [3, 0], flores: [0] });
    expect(quero(quero(g, 3), 0)).toMatchObject({ pontos: [0, 6], flores: [0, 3] });
  });

  it('peço flor: a flor escondida custa 3 tentos e os do truco, mesmo ganhando a mão', () => {
    const e = mesa('gauderio', '4c 5c 6c', '7o 3o 2o');
    let n = boa(canto(e, 0, 'flor'), 1); // esconde
    expect(n).toMatchObject({ pontos: [3, 0], flores: [0] });
    expect(florAPedir(n, 0)).toEqual([1]);
    n = peco(n, 0, 1);
    expect(florAPedir(n, 0)).toEqual([]);
    expect(vezTruco(n)).toBe(0);
    n = aplicar(aplicar(n, 0, { tipo: 'truco' }), 1, { tipo: 'aceitar' });
    const fim = seguir(n, [[0, '4c'], [1, '2o'], [1, '3o'], [0, '5c']]);
    // O assento 1 venceu as rodadas, mas os 2 do truco e os 3 da flor vão para quem pediu.
    expect(fim.pontos).toEqual([8, 0]);
    expect(fim.ultimaMao).toMatchObject({ time: 0, pontos: 2, flores: [{ time: 0, pontos: 3, alvo: 1, escondeu: true }] });
    expect(fim).toMatchObject({ flores: [], pedidosFlor: [] });
  });

  it('peço flor à toa custa 1 tento; só pede quem tem flor e depois de passada a vez do outro', () => {
    const e = mesa('gauderio', '4c 5c 6c', B);
    expect(florAPedir(e, 0)).toEqual([]);
    const n = peco(boa(canto(e, 0, 'flor'), 1), 0, 1);
    const fim = aplicar(aplicar(n, 0, { tipo: 'truco' }), 1, { tipo: 'correr' });
    expect(fim.pontos).toEqual([4, 1]);
    expect(fim.ultimaMao!.flores).toEqual([{ time: 1, pontos: 1, alvo: 1, escondeu: false }]);
    const semFlor = jogar(mesa('gauderio', A, '7o 3o 2o'), 0, '4e');
    expect(florAPedir({ ...canto(semFlor, 1, 'flor'), vez: 0 }, 0)).toEqual([]);
  });

  it('quem joga a primeira carta sem cantar escondeu a flor, e ninguém pergunta mais a ele', () => {
    const n = jogar(mesa('gauderio', '7o 3o 2o', '4c 5c 6c'), 0, '7o');
    const f = canto(n, 1, 'flor');
    expect(f).toMatchObject({ pontos: [0, 3], canto: null });
    expect(florAPedir(f, 1)).toEqual([0]);
    const fim = seguir(peco(f, 1, 0), [[1, '4c'], [0, '3o'], [1, '5c']]);
    expect(fim.pontos).toEqual([0, 7]);
  });

  it('o tento do pedido à toa conta antes do truco e pode fechar a partida', () => {
    const e = mesa('gauderio', '4c 5c 6c', B, { pontos: [10, 23] });
    const n = peco(boa(canto(e, 0, 'flor'), 1), 0, 1);
    expect(aplicar(aplicar(n, 0, { tipo: 'truco' }), 1, { tipo: 'correr' })).toMatchObject({ vencedor: 1, pontos: [13, 24] });
  });

  it('flor na mesa numa partida guardada antes da 0.37 continua', () => {
    const velho = mesa('gauderio', '7c 6c 1c', '7o 6o 5o');
    delete velho.flores;
    delete velho.pedidosFlor;
    const f: EstadoTruco = { ...velho, canto: { cantos: ['flor'], de: 0, responde: 1 } };
    expect(quero(quero(f, 1), 0).pontos).toEqual([0, 6]);
    expect(nao(f, 1).pontos).toEqual([4, 0]);
    expect(florAPedir({ ...velho, cantoFeito: true }, 0)).toEqual([]);
  });

  it('truco 2, retruco 3, vale quatro 4; tudo empatado leva o mão; o canto pode fechar a partida', () => {
    let e = aplicar(mesa('gauderio', A, B), 0, { tipo: 'truco' });
    expect(aplicar(e, 1, { tipo: 'correr' }).pontos).toEqual([1, 0]);
    e = aplicar(e, 1, { tipo: 'aumentar' });
    expect(aplicar(e, 0, { tipo: 'correr' }).pontos).toEqual([0, 2]);
    e = aplicar(e, 0, { tipo: 'aumentar' });
    expect(aplicar(e, 1, { tipo: 'correr' }).pontos).toEqual([3, 0]);
    expect(typeof aplicarTruco(e, 1, { tipo: 'aumentar' })).toBe('string');
    let p = mesa('gauderio', '3c 2c 4e', '3o 2o 4b');
    for (const [s, c] of [[0, '3c'], [1, '3o'], [0, '2c'], [1, '2o'], [0, '4e'], [1, '4b']] as const) p = jogar(p, s, c);
    expect(p.pontos).toEqual([1, 0]);
    const fim = quero(canto(mesa('gauderio', A, B, { pontos: [23, 20] }), 0, 'envido'), 1);
    expect(fim).toMatchObject({ vencedor: 0, pontos: [24, 20] });
    expect(vezTruco(fim)).toBeNull();
  });

  it('ir ao baralho: 2 antes de jogar sem canto (4 se o outro tem flor), 1 depois; sem carta coberta', () => {
    const e = mesa('gauderio', A, B);
    expect(aplicar(e, 0, { tipo: 'baralho' }).pontos).toEqual([0, 2]);
    expect(aplicar(mesa('gauderio', A, '7o 5o 2o'), 0, { tipo: 'baralho' }).pontos).toEqual([0, 4]);
    expect(aplicar(nao(canto(e, 0, 'envido'), 1), 0, { tipo: 'baralho' }).pontos).toEqual([1, 1]);
    const n = jogar(jogar(e, 0, '7c'), 1, '1b');
    expect(aplicar(n, 1, { tipo: 'baralho' }).pontos).toEqual([1, 0]);
    expect(typeof aplicarTruco(n, 1, { tipo: 'jogar', carta: carta('4o'), coberta: true })).toBe('string');
  });

  it('em duplas, a flor do parceiro entra no lugar do envido e a visão não mostra as cartas de ninguém', () => {
    const e: EstadoTruco = { ...novoTruco(4, 'd', 'gauderio'), maos: ['7c 6c 4e', '5o 4o 1b', '1o 2o 3o', '7e 5b 3e'].map(cartas) };
    expect(boa(boa(canto(e, 0, 'envido'), 3), 1)).toMatchObject({ pontos: [3, 0], cantoFeito: true });
    expect(visaoTruco(e, 0).maos.slice(1)).toEqual([3, 3, 3]);
  });
});

describe('partidas inteiras entre computadores nas outras variantes', () => {
  it('chegam ao fim, de 2 e de 4, e toda ação sugerida vale', () => {
    for (const v of ['mineiro', 'gauderio'] as const) for (const n of [2, 4] as const) for (const nivel of ['facil', 'medio', 'dificil'] as NivelTruco[]) {
      const usadas = new Set<string>();
      for (let k = 0; k < 15; k++) {
        let e = novoTruco(n, `v-${v}-${n}-${nivel}-${k}`, v), x = k + 7, passos = 0;
        while (e.vencedor === null && passos < 8000) {
          const s = vezTruco(e)!;
          x = (x * 1103515245 + 12345) & 0x7fffffff;
          for (const a of jogadasTruco(e, s)) expect(typeof aplicarTruco(e, s, a), JSON.stringify(a)).toBe('object');
          const a = jogadaTruco(e, s, nivel, x / 0x7fffffff);
          usadas.add(a.tipo === 'canto' ? a.canto : a.tipo);
          e = aplicar(e, s, a);
          passos++;
        }
        expect(Math.max(...e.pontos)).toBe(VARIANTES[v].meta);
      }
      if (v === 'gauderio') for (const c of ['envido', 'flor', 'quero', 'naoQuero', 'boa']) expect([...usadas]).toContain(c);
    }
  }, 60_000);
});
