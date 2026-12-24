<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { sementeNova } from '@ja/contrato';
  import { REGIOES, cardeal, distanciaCentros, pais, rumo, seta, sortearPais, type Pais } from '@ja/geo/paises';
  import { sentir } from '../../lib/sensacao.ts';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import CampoPais from './CampoPais.svelte';

  interface Estado { palpites: string[] }
  const MAX = 8;
  const s = new Sessao<{ segredo: string }, Estado>('pais-pistas');
  const COMO = [
    'Adivinhe o país em até oito palpites. Cada palpite mostra pistas comparando com o país secreto:',
    'a distância e a direção até ele (pelo centro dos países), o continente, se tem litoral (destacados quando iguais), e a população e a área (a seta diz se o secreto tem mais ou menos; ≈ é parecido, até 10% de diferença).',
  ];
  const seg = $derived(s.quebra ? pais(s.quebra.segredo) : null);
  const comparar = (a: number, b: number) => (Math.abs(a - b) / Math.max(a, b) < 0.1 ? '≈' : b > a ? '↑' : '↓');
  const milhoes = (n: number) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : `${Math.round(n / 1000)} mil`);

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

<Casca sessao={s} titulo="País pelas Pistas" comoJogar={COMO} opcoes={[{ id: 'n', titulo: 'Novo país secreto', descricao: 'Países com mais de 1 milhão de habitantes' }]} aoEscolher={(id) => s.comecar(id, 'Pistas', () => ({ quebra: { segredo: sortearPais(sementeNova(), (p) => p.populacao > 1_000_000).id }, estado: { palpites: [] } }))} semDesfazer tituloFim={s.terminou === 'vitoria' ? 'Acertou!' : 'Não foi dessa vez'} textoFim={seg ? `Era ${seg.nome}.` : ''}>
  {#snippet faixa()}{#if s.estado}<span class="ja-placar-item"><span class="ja-numero">{s.estado.palpites.length}</span> / {MAX}</span>{/if}{/snippet}
  {#if s.estado && seg}
    {#if !s.terminou}<div class="ja-pistas-campo" data-vazio={!s.estado.palpites.length || undefined}><CampoPais usados={s.estado.palpites} aoEscolher={tentar} />{#if !s.estado.palpites.length}<p class="ja-dica ja-pistas-dica">Chute um país: cada palpite mostra o que ele tem em comum com o país secreto (distância, direção, continente, população, área e litoral).</p>{/if}</div>{/if}
    {#if s.estado.palpites.length}
      <!-- Um cartão por palpite: nome com distância e direção em cima, quatro pistas embaixo (cabe sem rolar de lado). -->
      <ol class="ja-pistas">
        {#each [...s.estado.palpites].sort((a, b) => distanciaCentros(a, seg.id) - distanciaCentros(b, seg.id)) as id (id)}
          {const p = $derived(pais(id))}
          {const certo = $derived(id === seg.id)}
          <li class="ja-pista-cartao" data-certo={certo || undefined} data-ultimo={id === s.estado.palpites.at(-1) || undefined}>
            <div class="ja-pista-topo">
              <span class="ja-pista-nome">{p.nome}</span>
              {#if certo}<span class="ja-pista-dist">é este!</span>
              {:else}<span class="ja-pista-dist">{distanciaCentros(id, seg.id).toLocaleString('pt-BR')} km <span class="ja-seta" aria-hidden="true">{seta(rumo(p.latlon, seg.latlon))}</span> {cardeal(rumo(p.latlon, seg.latlon))}</span>{/if}
            </div>
            <div class="ja-pista-itens">
              <span class="ja-pista" data-certo={p.regiao === seg.regiao || undefined}><small>Continente</small>{REGIOES[p.regiao] ?? p.regiao}</span>
              <span class="ja-pista" data-certo={comparar(p.populacao, seg.populacao) === '≈' || undefined}><small>População</small>{milhoes(p.populacao)} {comparar(p.populacao, seg.populacao)}</span>
              <span class="ja-pista" data-certo={comparar(p.area, seg.area) === '≈' || undefined}><small>Área (km²)</small>{milhoes(p.area)} {comparar(p.area, seg.area)}</span>
              <span class="ja-pista" data-certo={p.semLitoral === seg.semLitoral || undefined}><small>Litoral</small>{p.semLitoral ? 'Não' : 'Sim'}</span>
            </div>
          </li>
        {/each}
      </ol>
    {/if}
  {/if}
</Casca>
