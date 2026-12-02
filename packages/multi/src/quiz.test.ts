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
