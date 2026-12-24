<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { sementeNova } from '@ja/contrato';
  import { carregarContornos, distanciaCentros, pais, cardeal, rumo, seta, sortearPais, type Pais, type Contorno } from '@ja/geo/paises';
  import { sentir } from '../../lib/sensacao.ts';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import CampoPais from './CampoPais.svelte';

  interface Estado { palpites: string[] }
  const MAX = 6;
  const s = new Sessao<{ segredo: string }, Estado>('pais-contorno');
  const COMO = [
    'Que país tem esse formato? Você tem seis palpites.',
    'Cada palpite errado mostra a distância até o país certo, a direção e o ponto cardeal (norte, nordeste...).',
  ];
  const seg = $derived(s.quebra ? pais(s.quebra.segredo) : null);
  // Contorno em alta resolução, carregado sob demanda (já vem projetado, sem esticar perto dos polos).
  let contornos = $state<Record<string, Contorno> | null>(null);
  void carregarContornos().then((c) => (contornos = c));
  const contorno = $derived(seg && contornos ? contornos[seg.id] : null);
  const vb = $derived.by(() => {
    if (!contorno) return '0 0 1 1';
    const [w, h] = contorno.caixa;
    const m = Math.max(w, h) * 0.08;
    return `${-m} ${-m} ${w + 2 * m} ${h + 2 * m}`;
  });

  function tentar(p: Pais) {
    if (!s.estado || !seg || s.terminou) return;
    const palpites = [...s.estado.palpites, p.id];
    s.mudar({ palpites }, false);
    if (p.id === seg.id) void s.terminar('vitoria');
    else if (palpites.length >= MAX) void s.terminar('derrota');
    else sentir('erro');
  }
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="País pelo Contorno" comoJogar={COMO} opcoes={[{ id: 'n', titulo: 'Novo contorno', descricao: 'Países com mais de 1 milhão de habitantes' }]} aoEscolher={(id) => s.comecar(id, 'Contorno', () => ({ quebra: { segredo: sortearPais(sementeNova(), (p) => p.temForma && p.populacao > 1_000_000).id }, estado: { palpites: [] } }))} semDesfazer tituloFim={s.terminou === 'vitoria' ? 'Acertou!' : 'Não foi dessa vez'} textoFim={seg ? `Era ${seg.nome}.` : ''}>
  {#snippet faixa()}{#if s.estado}<span class="ja-placar-item"><span class="ja-numero">{s.estado.palpites.length}</span> / {MAX}</span>{/if}{/snippet}
  {#if s.estado && seg}
    <div class="ja-centro"><svg class="ja-silhueta" viewBox={vb} role="img" aria-label="Contorno do país secreto">{#if contorno}<path d={contorno.d} />{/if}</svg></div>
    {#if !s.terminou}<CampoPais usados={s.estado.palpites} aoEscolher={tentar} />{/if}
    <div class="ja-palpites">
      {#each [...s.estado.palpites].sort((a, b) => distanciaCentros(a, seg.id) - distanciaCentros(b, seg.id)) as id (id)}
        {const km = $derived(distanciaCentros(id, seg.id))}
        <div class="ja-palpite" data-certo={id === seg.id || undefined}>
          <span class="ja-palpite-nome">{pais(id).nome}</span>
          {#if id === seg.id}<span class="ja-palpite-valor">certo!</span>
          {:else}<span class="ja-palpite-valor">{km.toLocaleString('pt-BR')} km</span><span class="ja-rumo"><span class="ja-seta" aria-hidden="true">{seta(rumo(pais(id).latlon, seg.latlon))}</span>{cardeal(rumo(pais(id).latlon, seg.latlon))}</span>{/if}
        </div>
      {/each}
    </div>
  {/if}
</Casca>
