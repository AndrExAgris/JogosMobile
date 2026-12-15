<script lang="ts">
  /** Termômetro e Dois Eixos no multiplayer: o alvo só no celular de quem dá a dica; cada um marca o próprio palpite. */
  import { Icone } from '@ja/ui';
  import type { AcaoEscala, EstadoEscala, Ponto } from '@ja/multi/jogos';
  import Status from '../../lib/jogo/Status.svelte';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';
  import { vibrar } from '../../lib/jogo/partida.ts';
  import Termometro from './Termometro.svelte';
  import Quadro from './Quadro.svelte';

  let { estado, assento, agir, terminou, nomes }: PropsTabuleiro<EstadoEscala, EstadoEscala, AcaoEscala> = $props();
  const fimDasRodadas = $derived(estado.atual >= estado.rodadas.length);
  const r = $derived(estado.rodadas[Math.min(estado.atual, estado.rodadas.length - 1)]);
  const souDador = $derived(r.dador === assento);
  let palpite = $state<number | Ponto | null>(null);
  let vendoAlvo = $state(false);
  // Rodada nova: o palpite local volta a vazio.
  $effect(() => { void estado.atual; palpite = null; vendoAlvo = false; });
  const enviado = $derived(assento >= 0 ? estado.palpites[assento] : null);
  const revelado = $derived(estado.fase === 'revelado');
  const iniciais = (i: number) => (i === assento ? 'Você' : (nomes[i] ?? `J${i + 1}`).slice(0, 8));
  const marcas = $derived(revelado ? estado.palpites.map((v, i) => (v === null ? null : { valor: v, rotulo: iniciais(i), minha: i === assento })).filter((m) => m !== null) : []);
  const alvoVisivel = $derived(revelado || (souDador && vendoAlvo) || (souDador && estado.fase !== 'dica'));
  const faltam = $derived(estado.palpites.filter((v, i) => v === null && i !== r.dador && !estado.saiu.includes(i)).length);
  const texto = $derived(
    terminou || fimDasRodadas ? '' : estado.fase === 'dica' ? (souDador ? 'Você dá a dica: segure "Ver alvo" sem mostrar a ninguém.' : `${nomes[r.dador] ?? 'Alguém'} está pensando na dica.`)
    : estado.fase === 'palpite' ? (souDador ? `Esperando os palpites (faltam ${faltam}).` : enviado !== null ? `Palpite enviado. Faltam ${faltam}.` : 'Ouça a dica e marque onde acha que está o alvo.')
    : `Rodada revelada.${souDador ? '' : ` ${nomes[r.dador] ?? 'Quem deu a dica'} passa para a próxima.`}`,
  );
</script>

<div class="ja-escala-tela">
  <div class="ja-escala-topo"><span>Rodada {Math.min(estado.atual + 1, estado.rodadas.length)} de {estado.rodadas.length}</span><span>Seus pontos: <strong>{assento >= 0 ? estado.pontos[assento] : 0}</strong></span></div>
  <Status {texto} />
  {#if r.eixos}<p class="ja-dica ja-sem-margem ja-centro-texto">Assunto: {r.eixos.dominio}</p>{/if}
  {#if estado.tipo === 'termometro'}
    <Termometro esquerda={r.par?.[0] ?? ''} direita={r.par?.[1] ?? ''} alvo={alvoVisivel ? (r.alvo as number) : null}
      palpite={!revelado && !souDador ? ((enviado ?? palpite) as number | null) : null} marcas={marcas as { valor: number; rotulo: string; minha?: boolean }[]}
      interativo={estado.fase === 'palpite' && !souDador && enviado === null && !terminou} aoMudar={(v) => (palpite = v)} acoes={botoes} />
  {:else}
    <Quadro x={{ menor: r.eixos?.x.menor ?? '', maior: r.eixos?.x.maior ?? '' }} y={{ menor: r.eixos?.y.menor ?? '', maior: r.eixos?.y.maior ?? '' }}
      alvo={alvoVisivel ? (r.alvo as Ponto) : null} palpite={!revelado && !souDador ? ((enviado ?? palpite) as Ponto | null) : null} marcas={marcas as { valor: Ponto; rotulo: string; minha?: boolean }[]}
      interativo={estado.fase === 'palpite' && !souDador && enviado === null && !terminou} aoMudar={(p) => (palpite = p)} />
    <div class="ja-escala-acoes">{@render botoes()}</div>
  {/if}
</div>

{#snippet botoes()}
  {#if !terminou && !fimDasRodadas}
    {#if estado.fase === 'dica' && souDador}
      <button class="botao ja-botao-alto ja-botao-largo ja-ver-alvo" type="button"
        onpointerdown={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); vendoAlvo = true; vibrar(15); }} onpointerup={() => (vendoAlvo = false)} onpointerleave={() => (vendoAlvo = false)} onpointercancel={() => (vendoAlvo = false)} oncontextmenu={(e) => e.preventDefault()}>
        <Icone nome={vendoAlvo ? 'eye' : 'eye-off'} /><span>{vendoAlvo ? 'Solte para esconder' : 'Segure para ver o alvo'}</span>
      </button>
      <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={() => agir({ tipo: 'dei-dica' })}><Icone nome="message-circle" /><span>Já dei a dica</span></button>
    {:else if estado.fase === 'palpite' && !souDador && enviado === null && assento >= 0}
      <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" disabled={palpite === null} onclick={() => palpite !== null && agir({ tipo: 'palpite', valor: palpite })}><Icone nome="check" /><span>Confirmar</span></button>
    {:else if revelado}
      {#if assento >= 0}<p class="ja-escala-ganho">{estado.ganhos[assento] === 0 ? 'Nenhum ponto' : `+${estado.ganhos[assento]} ${estado.ganhos[assento] === 1 ? 'ponto' : 'pontos'}`}</p>{/if}
      {#if souDador}
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={() => agir({ tipo: 'proxima' })}><Icone nome="arrow-right" /><span>{estado.atual + 1 >= estado.rodadas.length ? 'Terminar' : 'Próxima rodada'}</span></button>
      {/if}
    {/if}
  {/if}
{/snippet}
