import { describe, expect, it } from 'vitest';
import { partidaComBots } from './bots.ts';
import { cidadeMulti, type EstadoCidade, type AcaoCidade } from './jogos/index.ts';
import { quantosViloes } from './jogos/cidade.ts';

const aplicar = (e: EstadoCidade, j: number, a: AcaoCidade) => {
  const r = cidadeMulti.aplicarAcao(e, j, a);
  if ('erro' in r) throw new Error(r.erro);
  return r.estado;
};
const O = { tema: 'assassino', minutos: '3', revelar: 'sim' };

describe('Cidade Dorme', () => {
  it('papéis: vilões por tamanho da mesa, um detetive e um anjo; só o host avança', () => {
    for (const n of [5, 7, 10, 13, 16]) {
      const e = cidadeMulti.setup(n, O, `p${n}`, { host: 2 });
      expect(e.papeis.filter((p) => p === 'vilao').length).toBe(quantosViloes(n));
      expect(e.papeis.filter((p) => p === 'detetive').length).toBe(1);
      expect(e.papeis.filter((p) => p === 'anjo').length).toBe(1);
      expect(e.condutor).toBe(2);
      expect('erro' in cidadeMulti.aplicarAcao(e, 0, { tipo: 'avancar' })).toBe(true);
    }
  });
  it('visão: cada um vê só o próprio papel; vilões se veem; detetive vê só a própria investigação', () => {
    let e = cidadeMulti.setup(8, O, 'v', { host: 0 });
    const viloes = e.papeis.map((p, i) => (p === 'vilao' ? i : -1)).filter((i) => i >= 0);
    const det = e.papeis.indexOf('detetive');
    const cid = e.papeis.indexOf('cidadao');
    expect(cidadeMulti.visao(e, cid).papeis.filter((p) => p !== null)).toEqual(['cidadao']);
    expect(cidadeMulti.visao(e, viloes[0]).papeis.filter((p) => p === 'vilao').length).toBe(viloes.length);
    e = aplicar(e, 0, { tipo: 'avancar' });
    e = aplicar(e, det, { tipo: 'escolher', em: viloes[0] });
    expect(cidadeMulti.visao(e, det).investigacoes).toEqual([[1, viloes[0], true]]);
    expect(cidadeMulti.visao(e, cid).investigacoes).toEqual([]);
  });
  it('noite: o anjo salva o alvo; sem proteção, o alvo morre; o anjo não repete a proteção', () => {
    let e = cidadeMulti.setup(6, O, 'n', { host: 0 });
    const vilao = e.papeis.indexOf('vilao'), anjo = e.papeis.indexOf('anjo');
    const vitima = e.papeis.indexOf('cidadao');
    e = aplicar(e, 0, { tipo: 'avancar' });
    e = aplicar(e, vilao, { tipo: 'escolher', em: vitima });
    e = aplicar(e, anjo, { tipo: 'escolher', em: vitima });
    e = aplicar(e, 0, { tipo: 'avancar' });
    expect(e.ultimaNoite).toEqual({ morto: null, salvo: true, investigou: false });
    expect(e.vivos[vitima]).toBe(true);
    e = aplicar(e, 0, { tipo: 'avancar' }); // dia
    e = aplicar(e, 0, { tipo: 'avancar' }); // votação
    e = aplicar(e, 0, { tipo: 'avancar' }); // veredito sem votos
    expect(e.ultimoDia!.eliminado).toBeNull();
    e = aplicar(e, 0, { tipo: 'avancar' }); // noite 2
    expect('erro' in cidadeMulti.aplicarAcao(e, anjo, { tipo: 'escolher', em: vitima })).toBe(true);
    e = aplicar(e, vilao, { tipo: 'escolher', em: vitima });
    e = aplicar(e, 0, { tipo: 'avancar' });
    expect(e.ultimaNoite!.morto).toBe(vitima);
    expect(e.vivos[vitima]).toBe(false);
    expect(cidadeMulti.visao(e, anjo).papeis[vitima]).toBe('cidadao');
  });
  it('votação elimina o vilão e a cidade vence', () => {
    let e = cidadeMulti.setup(5, O, 'd', { host: 0 });
    const vilao = e.papeis.indexOf('vilao');
    e = aplicar(e, 0, { tipo: 'avancar' });
    e = aplicar(e, 0, { tipo: 'avancar' });
    e = aplicar(e, 0, { tipo: 'avancar' });
    e = aplicar(e, 0, { tipo: 'avancar' });
    for (let i = 0; i < 5; i++) if (i !== vilao) e = aplicar(e, i, { tipo: 'votar', em: vilao });
    e = aplicar(e, 0, { tipo: 'avancar' });
    expect(e.vencedor).toBe('cidade');
    e = aplicar(e, 0, { tipo: 'avancar' });
    const f = cidadeMulti.fim(e)!;
    expect(f.vencedores).not.toContain(vilao);
    expect(f.vencedores.length).toBe(4);
  });
  it('partidas inteiras com robôs, com e sem quedas', () => {
    for (let i = 0; i < 8; i++) {
      const r = partidaComBots({ jogo: cidadeMulti, jogadores: 5 + (i % 6), semente: `c${i}`, quedas: i % 2 ? 0.05 : 0, opcoes: { tema: ['assassino', 'lobisomem', 'bruxa'][i % 3] } });
      expect(r.fim).not.toBeNull();
    }
  });
});
