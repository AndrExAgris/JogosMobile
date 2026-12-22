<script lang="ts">
  /** Dado Mentiroso no multiplayer: cada um vê os próprios dados no seu celular. */
  import { untrack } from 'svelte';
  import { Icone } from '@ja/ui';
  import { apostaValida, faceMinima, temCoringa, totalDados } from '@ja/nucleo-dados/mentiroso';
  import type { AcaoMentiroso, EstadoMentirosoMulti } from '@ja/multi/jogos';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';
  import Dado from './Dado.svelte';

  let { visao: e, assento, minhaVez, agir, terminou, nomes }: PropsTabuleiro<EstadoMentirosoMulti, EstadoMentirosoMulti, AcaoMentiroso> = $props();
  let quantidade = $state(1);
  let face = $state(2);
  const meus = $derived(assento >= 0 ? e.dados[assento] : []);

  $effect(() => {
    // Sugere a menor aposta válida quando a aposta da mesa muda.
    const a = e.aposta, min = faceMinima(e);
    untrack(() => {
      if (a) {
        let q = a.quantidade, f = a.face + 1;
        if (f > 6) { f = min; q++; }
        quantidade = Math.min(q, totalDados(e)); face = f;
      } else { quantidade = 1; face = min; }
    });
  });
  function escolherFace(f: number) {
    face = f;
    if (!e.aposta) return;
    const minimo = f > e.aposta.face ? e.aposta.quantidade : e.aposta.quantidade + 1;
    if (quantidade < minimo) quantidade = Math.min(minimo, totalDados(e));
  }
  const nome = (j: number) => nomes[j] ?? `Jogador ${j + 1}`;
</script>

<div class="ja-mentiroso-mesa" aria-label="Dados de cada jogador">
  {#each e.dados as d, j (j)}
    <span class="etiqueta" data-cor={j === e.vez && !terminou ? 'primaria' : undefined}>{nome(j)}: {e.saiu.includes(j) ? 'saiu' : d.length ? `${d.length} ${d.length === 1 ? 'dado' : 'dados'}` : 'fora'}</span>
  {/each}
</div>
<div class="ja-mentiroso-aposta" aria-live="polite">
  {#if e.aposta}
    <span class="ui-pequeno texto-2">{nome(e.aposta.jogador)} {e.aposta.jogador === assento ? 'apostou' : 'aposta'} que há pelo menos</span>
    <span class="ja-mentiroso-valor"><span class="ja-numero-grande">{e.aposta.quantidade}</span> × <Dado valor={e.aposta.face} /></span>
  {:else}
    <span class="ui-pequeno texto-2">Ninguém apostou ainda nesta rodada</span>
  {/if}
  <span class="ui-pequeno texto-2">{totalDados(e)} dados na mesa · {temCoringa(e) ? 'o 1 é coringa' : 'sem coringa'}</span>
</div>
{#if e.revelacao}
  {const r = $derived(e.revelacao)}
  <div class="aviso" role="status">
    <Icone nome="eye" />
    <div>
      <p class="aviso-titulo">{nome(r.duvidou)} duvidou de {r.aposta.quantidade} × {r.aposta.face}</p>
      <p>Havia {r.total}{temCoringa(e) ? ' (contando os 1)' : ''}. {r.perdeu === assento ? 'Você perdeu' : `${nome(r.perdeu)} perdeu`} um dado.</p>
    </div>
  </div>
  <div class="ja-revelacao">
    {#each r.dados as d, j (j)}
      {#if d.length}<div class="ja-dados-linha ja-dados-mini"><span class="ui-pequeno texto-2 ja-revelacao-nome">{nome(j)}</span>{#each d as val, k (k)}<Dado valor={val} guardado={val === r.aposta.face || (temCoringa(e) && val === 1)} />{/each}</div>{/if}
    {/each}
  </div>
{/if}
{#if !terminou && assento >= 0}
  <div class="ja-dados-base">
    {#if meus.length}
      <p class="ui-pequeno texto-2 ja-sem-margem">Seus dados</p>
      <div class="ja-dados-linha ja-dados-grandes">{#each meus as val, k (`${e.rodada}-${k}`)}<Dado valor={val} rolando />{/each}</div>
    {:else}
      <p class="ja-dica">Você ficou sem dados. Dá para assistir até o fim.</p>
    {/if}
    {#if minhaVez}
      <div class="ja-aposta">
        <div class="ja-aposta-campo">
          <span class="ui-pequeno texto-2">Quantidade</span>
          <div class="ja-botoes">
            <button class="botao botao-icone" type="button" aria-label="Menos" onclick={() => (quantidade = Math.max(1, quantidade - 1))}><Icone nome="minus" /></button>
            <span class="ja-numero">{quantidade}</span>
            <button class="botao botao-icone" type="button" aria-label="Mais" onclick={() => (quantidade = Math.min(totalDados(e), quantidade + 1))}><Icone nome="plus" /></button>
          </div>
        </div>
        <div class="ja-aposta-campo">
          <span class="ui-pequeno texto-2">Face</span>
          <div class="segmentado" role="group" aria-label="Face">
            {#each [1, 2, 3, 4, 5, 6].filter((f) => f >= faceMinima(e)) as f (f)}<button type="button" aria-pressed={face === f} onclick={() => escolherFace(f)}>{f}</button>{/each}
          </div>
        </div>
      </div>
      <div class="ja-acoes-dados">
        <button class="botao botao-destrutivo ja-botao-alto" type="button" disabled={!e.aposta} onclick={() => agir({ tipo: 'duvidar' })}><span>Duvido!</span></button>
        <button class="botao botao-primario ja-botao-alto" type="button" disabled={!apostaValida(e, quantidade, face)} onclick={() => agir({ tipo: 'apostar', quantidade, face })}><span>Apostar {quantidade} × {face}</span></button>
      </div>
    {/if}
  </div>
{/if}
