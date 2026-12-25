<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { criarAleatorio, sementeNova } from '@ja/contrato';
  import { lancesXadrez } from '@ja/nucleo-tabuleiro/xadrez';
  import { acharLance, avancar, corDoProblema, doNivel, iniciar, lerProblemas, ordemDos, resolvido, tentar, vezDoAdversario, type EstadoProblema, type NivelProblema, type Problema } from '@ja/nucleo-tabuleiro/problemas';
  import type { AcaoXadrez } from '@ja/multi/jogos';
  import urlProblemas from '../../../../../data/xadrez/problemas.txt?url';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir } from '../../lib/sensacao.ts';
  import XadrezMulti from '../xadrez/XadrezMulti.svelte';

  interface Estado extends EstadoProblema { erros: number; dicas: number }
  const s = new Sessao<Problema, Estado>('problemas-xadrez', { semRelogio: true, venceu: (p, e) => resolvido(p, e) });
  const OPCOES = [
    { id: 'facil', titulo: 'Fácil', descricao: 'Um ou dois lances' },
    { id: 'medio', titulo: 'Médio', descricao: 'Até quatro lances' },
    { id: 'dificil', titulo: 'Difícil', descricao: 'Até quatro lances, com respostas menos óbvias' },
  ];
  const COMO = [
    'O adversário faz um lance e deixa uma chance. Ache o melhor lance: pode ser um xeque-mate, ganhar uma peça ou salvar uma posição perdida.',
    'Toque numa peça e depois na casa de destino, ou arraste. Se o lance não for o melhor, ele não é feito e conta um erro; tente outro. Acertou, o adversário responde e você segue até o fim da sequência.',
    'A dica mostra qual peça mexer. Quando há mais de um xeque-mate, qualquer um vale.',
    'São mais de 4.000 problemas de partidas de verdade, separados pela dificuldade. Nenhum se repete antes de você passar por todos os do nível.',
  ];

  const p = $derived(s.quebra);
  const e = $derived(s.estado);
  let aviso = $state('');
  let certo = $state(false);

  /** Fila de cada nível: a ordem sai da semente guardada, então basta lembrar em que posição parou. */
  function proximo(lista: Problema[], nivel: string): Problema {
    const chave = `ja-problemas-xadrez:${nivel}`;
    let fila = { semente: sementeNova(), pos: 0 };
    try {
      const g = JSON.parse(localStorage.getItem(chave) ?? 'null') as typeof fila | null;
      if (g && typeof g.semente === 'string' && Number.isInteger(g.pos) && g.pos >= 0 && g.pos < lista.length) fila = g;
    } catch { /* sem armazenamento local */ }
    const escolhido = lista[ordemDos(lista.length, criarAleatorio(fila.semente))[fila.pos]];
    try { localStorage.setItem(chave, JSON.stringify({ semente: fila.semente, pos: fila.pos + 1 })); } catch { /* sem armazenamento local */ }
    return escolhido;
  }
  let banco: Promise<Problema[]> | null = null;
  function carregarBanco() {
    banco ??= fetch(urlProblemas).then((r) => { if (!r.ok) throw new Error('Os problemas não abriram. Tente de novo.'); return r.text(); }).then(lerProblemas)
      .catch((erro: unknown) => { banco = null; throw erro; });
    return banco;
  }
  function comecar(id: string) {
    aviso = '';
    certo = false;
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, async () => {
      const quebra = proximo(doNivel(await carregarBanco(), id as NivelProblema), id);
      return { quebra, estado: { ...iniciar(quebra), erros: 0, dicas: 0 } };
    });
  }

  // O adversário joga sozinho, com uma pausa para dar tempo de ver a posição.
  $effect(() => {
    if (!p || !e || s.fase !== 'jogo' || s.terminou || !vezDoAdversario(p, e)) return;
    const t = setTimeout(() => { s.mudar({ ...e, ...avancar(p, e) }, false); certo = false; }, e.passo === 0 ? 900 : 600);
    return () => clearTimeout(t);
  });

  const minhaVez = $derived(!!p && !!e && !s.terminou && !vezDoAdversario(p, e) && !resolvido(p, e));
  function agir(a: AcaoXadrez): string | null {
    if (!p || !e || !minhaVez) return 'Espere a vez.';
    const l = lancesXadrez(e.tabuleiro).find((x) => x.de === a.de && x.para === a.para && (x.promocao ?? null) === (a.promocao ?? null));
    if (!l) return 'Esse lance não vale.';
    const n = tentar(p, e, l);
    if (!n) {
      s.mudar({ ...e, erros: e.erros + 1 }, false);
      aviso = 'Há um lance melhor. Tente outro.';
      certo = false;
      sentir('erro');
      return aviso;
    }
    aviso = '';
    certo = true;
    sentir('acerto');
    s.mudar({ ...e, ...n }, false);
    return null;
  }
  function dica() {
    if (!p || !e || !minhaVez) return;
    const l = acharLance(e.tabuleiro, p.lances[e.passo]);
    if (!l) return;
    const peca = { k: 'o rei', q: 'a dama', r: 'a torre', b: 'o bispo', n: 'o cavalo', p: 'o peão' }[e.tabuleiro.casas[l.de].toLowerCase()];
    aviso = `Mexa ${peca} de ${p.lances[e.passo].slice(0, 2)}.`;
    s.mudar({ ...e, dicas: e.dicas + 1 }, false);
  }
  function desistir() {
    if (!p || !e) return;
    // Faz a sequência até o fim, para o tabuleiro parar na posição resolvida.
    let n: EstadoProblema = e;
    while (!resolvido(p, n)) { const x = avancar(p, n); if (x === n) break; n = x; }
    const final = { ...e, ...n };
    void s.terminar('derrota').then(() => (s.estado = final));
  }
  /** Lances da solução, em casas: "d5 para g2". */
  const solucao = $derived(p ? p.lances.filter((_, i) => i % 2).map((l) => `${l.slice(0, 2)} para ${l.slice(2, 4)}`).join(', depois ') : '');
  const texto = $derived(aviso || (minhaVez ? (certo ? 'Isso! Qual é o próximo?' : `Ache o melhor lance das ${corDoProblema(p!) === 'b' ? 'brancas' : 'pretas'}.`) : e && !s.terminou ? 'O adversário joga.' : ''));
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca fimNeutro sessao={s} titulo="Problemas de Xadrez" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} semRelogio semDesfazer
  tituloFim={s.terminou === 'derrota' ? '' : 'Resolvido!'} textoFim={p ? `${s.terminou === 'derrota' ? `Solução: ${solucao}. ` : ''}Dificuldade ${p.nota}.` : ''}
  errosFim={e?.erros} detalhesFim={e?.dicas ? [['Dicas', String(e.dicas)]] : []}>
  {#snippet centro()}{#if e?.erros}<span class="ja-placar-item"><span class="ja-numero">{e.erros}</span> {e.erros === 1 ? 'erro' : 'erros'}</span>{/if}{/snippet}
  {#snippet rodape()}
    <button class="botao" type="button" disabled={!minhaVez} onclick={dica}><Icone nome="bulb" /><span>Dica</span></button>
    <button class="botao botao-terciario" type="button" disabled={!minhaVez} onclick={desistir}><span>Ver solução</span></button>
  {/snippet}
  {#if p && e}
    <p class="problema-texto" role="status">{texto}</p>
    <XadrezMulti estado={e.tabuleiro} visao={e.tabuleiro} assento={corDoProblema(p) === 'b' ? 0 : 1} {minhaVez} {agir} terminou={!!s.terminou} nomes={[]} semCor />
  {/if}
</Casca>

<style>
  @media (orientation: landscape) and (max-height: 560px) { :global(.ja-jogo:has(.problema-texto) .ja-xadrez) { --lado: max(calc(100dvh - 140px), 264px); } }
  .problema-texto { margin: 0; min-height: 24px; padding-inline: var(--grade-margem-compacta); text-align: center; font: 600 16px/24px var(--font-interface); color: var(--texto); }
</style>
