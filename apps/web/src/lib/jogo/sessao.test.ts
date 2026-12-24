import { beforeEach, describe, expect, it, vi } from 'vitest';

// Sem navegador: o documento só precisa aceitar os ouvintes de visibilidade.
vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: () => {}, removeEventListener: () => {} });

const partidas = new Map<string, unknown>();
const registradas: { jogo: string; venceu: boolean; tempo: number }[] = [];
vi.mock('./partida.ts', () => ({
  salvarPartida: async (jogo: string, dados: unknown) => { partidas.set(jogo, structuredClone(dados)); },
  lerPartida: async (jogo: string) => structuredClone(partidas.get(jogo)),
  apagarPartida: async (jogo: string) => { partidas.delete(jogo); },
}));
vi.mock('../sensacao.ts', () => ({ sentirJogada: () => {} }));
vi.mock('../estatisticas.ts', () => ({
  registrarHistorico: async () => {},
  registrarPartida: async (jogo: string, _v: string, venceu: boolean, tempo: number) => { registradas.push({ jogo, venceu, tempo }); return false; },
}));

const { Sessao } = await import('./sessao.svelte.ts');

interface Estado { placar: number; vencedor: number | null }
const nova = () => new Sessao<{ ia: boolean }, Estado>('teste', {
  fim: (_q, e) => (e.vencedor === null ? null : e.vencedor === 0 ? 'vitoria' : 'derrota'),
});
const esperar = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  partidas.clear();
  registradas.length = 0;
  vi.useRealTimers();
});

describe('Sessao: fim com espera', () => {
  it('terminarEm termina depois do prazo', async () => {
    vi.useFakeTimers();
    const s = nova();
    await s.comecar('padrao', 'Padrão', () => ({ quebra: { ia: true }, estado: { placar: 0, vencedor: null } }));
    s.mudar({ placar: 1, vencedor: 0 }, false);
    s.terminarEm('vitoria', 1500);
    expect(s.terminou).toBeNull();
    await vi.advanceTimersByTimeAsync(1500);
    expect(s.terminou).toBe('vitoria');
    expect(partidas.has('teste')).toBe(false);
    expect(registradas).toHaveLength(1);
  });

  it('começar outra partida durante a espera termina a anterior na hora, e não a nova', async () => {
    vi.useFakeTimers();
    const s = nova();
    await s.comecar('padrao', 'Padrão', () => ({ quebra: { ia: true }, estado: { placar: 0, vencedor: null } }));
    s.mudar({ placar: 1, vencedor: 1 }, false);
    s.terminarEm('derrota', 1500);
    s.nova();
    await s.comecar('padrao', 'Padrão', () => ({ quebra: { ia: true }, estado: { placar: 0, vencedor: null } }));
    await vi.advanceTimersByTimeAsync(3000);
    expect(registradas.map((r) => r.venceu)).toEqual([false]);
    expect(s.terminou).toBeNull();
    expect(s.fase).toBe('jogo');
  });

  it('sair durante a espera termina a partida (não fica salva pela metade)', async () => {
    const s = nova();
    await s.comecar('padrao', 'Padrão', () => ({ quebra: { ia: true }, estado: { placar: 0, vencedor: null } }));
    s.mudar({ placar: 1, vencedor: 0 }, false);
    s.terminarEm('vitoria', 60_000);
    s.destruir();
    await esperar();
    expect(registradas).toHaveLength(1);
    expect(partidas.has('teste')).toBe(false);
  });

  it('partida salva já acabada termina ao ser retomada', async () => {
    partidas.set('teste', { quebra: { ia: true }, estado: { placar: 3, vencedor: 1 }, tempo: 1000, variante: 'padrao', nomeVariante: 'Padrão' });
    const s = nova();
    expect(await s.carregar()).toBe(true);
    s.continuar();
    await esperar();
    expect(s.terminou).toBe('derrota');
    expect(registradas).toHaveLength(1);
    expect(partidas.has('teste')).toBe(false);
  });

  it('partida salva em andamento continua normalmente', async () => {
    partidas.set('teste', { quebra: { ia: true }, estado: { placar: 2, vencedor: null }, tempo: 1000, variante: 'padrao', nomeVariante: 'Padrão' });
    const s = nova();
    await s.carregar();
    s.continuar();
    expect(s.terminou).toBeNull();
    expect(s.estado).toEqual({ placar: 2, vencedor: null });
    s.destruir();
  });

  it('grava uma vez só depois de jogadas seguidas, e na hora ao sair', async () => {
    vi.useFakeTimers();
    const s = nova();
    await s.comecar('padrao', 'Padrão', () => ({ quebra: { ia: true }, estado: { placar: 0, vencedor: null } }));
    s.mudar({ placar: 1, vencedor: null });
    s.mudar({ placar: 2, vencedor: null });
    expect((partidas.get('teste') as { estado: Estado }).estado.placar).toBe(0);
    await vi.advanceTimersByTimeAsync(300);
    expect((partidas.get('teste') as { estado: Estado }).estado.placar).toBe(2);
    s.mudar({ placar: 3, vencedor: null });
    s.destruir();
    expect((partidas.get('teste') as { estado: Estado }).estado.placar).toBe(3);
  });

  it('uma gravação atrasada não ressuscita a partida terminada', async () => {
    vi.useFakeTimers();
    const s = nova();
    await s.comecar('padrao', 'Padrão', () => ({ quebra: { ia: true }, estado: { placar: 0, vencedor: null } }));
    s.mudar({ placar: 1, vencedor: 0 });
    await s.terminar('vitoria');
    await vi.advanceTimersByTimeAsync(1000);
    expect(partidas.has('teste')).toBe(false);
  });

  it('jogada sem desfazer também conta como partida em andamento', async () => {
    const s = nova();
    await s.comecar('padrao', 'Padrão', () => ({ quebra: { ia: true }, estado: { placar: 0, vencedor: null } }));
    expect(s.emAndamento).toBe(false);
    s.mudar({ placar: 1, vencedor: null }, false);
    expect(s.emAndamento).toBe(true);
    s.destruir();
  });
});
