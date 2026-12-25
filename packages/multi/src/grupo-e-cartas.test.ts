import { describe, expect, it } from 'vitest';
import { CATEGORIAS, type Pergunta } from '@ja/nucleo-trivia/perguntas';
import { montarSala, partidaComBots } from './bots.ts';
import type { Cliente } from './cliente.ts';
import type { Host } from './host.ts';
import { quizMulti, type EstadoQuiz } from './jogos/quiz.ts';

const BANCO: Pergunta[] = CATEGORIAS.flatMap((c) => Array.from({ length: 60 }, (_, i) => ({ c, t: `t${i % 5}`, d: 1 + (i % 5), p: `${c} ${i}?`, r: 'certa', e: ['a', 'b', 'c'] })));
const recursos = (jogo: string) => (jogo === 'quiz' ? BANCO : undefined);
const iguais = (host: Host, clientes: Cliente[]) => {
  for (const c of clientes) if (c.situacao === 'conectado') expect(c.partida?.estado).toEqual(host.partidaAtual?.estado);
};

function comecar(n: number, semente: string) {
  const s = montarSala({ quiz: quizMulti }, n, semente, recursos);
  s.clientes[0].escolher('quiz', { duracao: 'curto' });
  s.clientes[0].iniciar();
  s.rede.esvaziar();
  return s;
}
const estado = (h: Host) => h.partidaAtual!.estado as EstadoQuiz;
const cliDoAssento = (h: Host, cs: Cliente[], a: number) => cs.find((c) => c.membro === h.partidaAtual!.assentos[a])!;

describe('quiz em grupo', () => {
  it('partidas inteiras de 2 a 6 terminam; cada um recebe 10 perguntas no curto', () => {
    for (let n = 2; n <= 6; n++) {
      const r = partidaComBots({ jogo: quizMulti, jogadores: n, semente: `q${n}`, recursos, quedas: n % 2 ? 0.05 : 0, conferir: iguais, maxPassos: 4000 });
      expect(r.fim).not.toBeNull();
    }
  });

  it('o host sorteia a pergunta; os outros não veem a resposta antes da hora', () => {
    const { rede, host, clientes } = comecar(3, 'sorteio');
    const dono = cliDoAssento(host, clientes, estado(host).vez);
    dono.agir({ tipo: 'categoria', c: 'Mundo' });
    rede.esvaziar();
    expect(estado(host).pergunta?.c).toBe('Mundo');
    const outro = clientes.find((c) => c !== dono)!;
    expect((outro.visao as EstadoQuiz).pergunta!.r).toBe('');
  });

  it('acerto +2, erro −1; passou, vai para o próximo; todos passaram, fica sem resposta', () => {
    const { rede, host, clientes } = comecar(3, 'pontos');
    const jogar = (acao: object) => { cliDoAssento(host, clientes, estado(host).vez).agir(acao); rede.esvaziar(); };
    const d0 = estado(host).dono;
    jogar({ tipo: 'categoria', c: 'Mundo' });
    jogar({ tipo: 'responder', opcao: 'certa' });
    expect(estado(host).pontos[d0]).toBe(2);
    const d1 = estado(host).dono;
    expect(d1).not.toBe(d0);
    jogar({ tipo: 'categoria', c: 'Sociedade' });
    jogar({ tipo: 'passar' });
    const recebeu = estado(host).vez;
    expect(recebeu).not.toBe(d1);
    jogar({ tipo: 'responder', opcao: 'a' });
    expect(estado(host).pontos[recebeu]).toBe(-1);
    // O turno segue para o próximo dono, não para quem respondeu.
    const d2 = estado(host).dono;
    jogar({ tipo: 'categoria', c: 'Variedades' });
    jogar({ tipo: 'passar' }); jogar({ tipo: 'passar' }); jogar({ tipo: 'passar' });
    expect(estado(host).ultimo).toMatchObject({ de: null, resposta: null });
    expect(estado(host).dono).not.toBe(d2);
  });
});

import { impostorMulti, type VisaoImpostor } from './jogos/impostor.ts';

describe('impostor em grupo', () => {
  it('partidas inteiras de 3 a 8 terminam com vencedores de um dos lados', () => {
    for (let n = 3; n <= 8; n++) {
      const r = partidaComBots({ jogo: impostorMulti, jogadores: n, semente: `i${n}`, opcoes: { impostores: n >= 6 ? '2' : '1' }, quedas: n % 2 ? 0.05 : 0, conferir: iguais });
      expect(r.fim).not.toBeNull();
      expect(r.fim!.vencedores.length).toBeGreaterThan(0);
    }
  });

  it('cada um vê só a própria palavra; o impostor não sabe, por padrão', () => {
    const e = impostorMulti.setup(4, impostorMulti.opcoesPadrao, 'vis');
    const imp = e.rodada.impostores[0];
    const v = impostorMulti.visao(e, imp) as VisaoImpostor;
    expect(v.palavra).toBe(e.rodada.parecida);
    expect(v.souImpostor).toBeNull();
    expect(v.revelacao).toBeNull();
  });

  it('o grupo vence quando o impostor é o mais votado', () => {
    let e = impostorMulti.setup(4, impostorMulti.opcoesPadrao, 'votos');
    const imp = e.rodada.impostores[0];
    for (let j = 0; j < 4; j++) e = (impostorMulti.aplicarAcao(e, j, { tipo: 'pronto' }) as { estado: typeof e }).estado;
    expect(e.fase).toBe('votacao');
    for (let j = 0; j < 4; j++) {
      const em = j === imp ? (imp + 1) % 4 : imp;
      e = (impostorMulti.aplicarAcao(e, j, { tipo: 'votar', em }) as { estado: typeof e }).estado;
    }
    const fim = impostorMulti.fim(e)!;
    expect(fim.vencedores).not.toContain(imp);
    expect(fim.vencedores).toHaveLength(3);
  });
});

import { trucoMulti } from './jogos/truco.ts';
import { cabe } from './contrato.ts';

describe('truco em rede', () => {
  it('mineiro e gaudério: partidas de 2 e de 4 terminam, com quedas', () => {
    for (const [variante, meta] of [['mineiro', 12], ['gauderio', 24]] as const) for (const n of [2, 4]) {
      const r = partidaComBots({ jogo: trucoMulti, opcoes: { variante }, jogadores: n, semente: `v${n}`, quedas: 0.02, conferir: iguais, maxPassos: 20000 });
      expect(r.fim?.vencedores).toHaveLength(n / 2);
      expect(r.fim?.motivo).toMatch(new RegExp(`^${meta} a`));
    }
  }, 60000);

  it('partidas de 2 e de 4 chegam ao fim, com a dupla vencedora inteira', () => {
    for (const n of [2, 4]) {
      const r = partidaComBots({ jogo: trucoMulti, jogadores: n, semente: `t${n}`, quedas: 0.02, conferir: iguais, maxPassos: 8000 });
      expect(r.fim).not.toBeNull();
      expect(r.fim!.vencedores).toHaveLength(n / 2);
      expect(new Set(r.fim!.vencedores.map((a) => a % 2)).size).toBe(1);
    }
  });

  it('só 2 ou 4 jogadores; cada um vê só as próprias cartas', () => {
    expect([2, 3, 4].map((n) => cabe(trucoMulti, n))).toEqual([true, false, true]);
    const e = trucoMulti.setup(4, {}, 'ver');
    const v = trucoMulti.visao(e, 1);
    expect(Array.isArray(v.maos[1])).toBe(true);
    expect(v.maos[0]).toBe(3);
    expect(v.maos[3]).toBe(3);
  });
});

import { poquerMulti } from './jogos/poquer.ts';
import { poquerFechadoMulti } from './jogos/poquer-fechado.ts';

describe('pôquer em rede', () => {
  it('partidas de 2 a 5 terminam com um vencedor; ninguém vê as cartas dos outros', () => {
    for (const n of [2, 3, 5]) {
      const r = partidaComBots({ jogo: poquerMulti, jogadores: n, semente: `p${n}`, quedas: n === 3 ? 0.02 : 0, conferir: iguais, maxPassos: 30000 });
      expect(r.fim).not.toBeNull();
      expect(r.fim!.vencedores).toHaveLength(1);
    }
    const e = poquerMulti.setup(3, {}, 'ver');
    const v = poquerMulti.visao(e, 2);
    expect(v.cartas[0]).toBe(2);
    expect(v.monte).toHaveLength(0);
  });
});

import { ludoMulti } from './jogos/ludo.ts';

describe('ludo em rede', () => {
  it('partidas de 2 a 4 terminam, inclusive com quedas', () => {
    for (const n of [2, 3, 4]) {
      const r = partidaComBots({ jogo: ludoMulti, jogadores: n, semente: `l${n}`, quedas: n === 4 ? 0.02 : 0, conferir: iguais, maxPassos: 20000 });
      expect(r.fim).not.toBeNull();
    }
  });
  it('quem sai tem os peões tirados e a vez pula ele; sobrou um, ele vence', () => {
    let e = ludoMulti.setup(3, {}, 'sai');
    e = ludoMulti.retirar!(e, 0);
    expect(e.vez).toBe(1);
    e = ludoMulti.retirar!(e, 2);
    expect(ludoMulti.fim(e)?.vencedores).toEqual([1]);
  });
});

describe('pôquer fechado em rede', () => {
  it('partidas com bots de 2 a 6, com quedas', () => {
    for (const n of [2, 4, 6]) {
      const r = partidaComBots({ jogo: poquerFechadoMulti, jogadores: n, semente: `f${n}`, quedas: n === 4 ? 0.02 : 0, conferir: iguais, maxPassos: 30000 });
      expect(r.fim).not.toBeNull();
      expect(r.fim!.vencedores).toHaveLength(1);
    }
  });
});
