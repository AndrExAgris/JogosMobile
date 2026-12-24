<script lang="ts">
  /*
   * Mesa do Pôquer Fechado, a mesma no jogo local e no multiplayer: os outros em cima (fichas,
   * aposta, quantas trocou), o pote no meio, as suas cinco cartas embaixo e as ações no pé. Na
   * troca, tocar nas cartas marca as que vão para o descarte.
   */
  import { Icone } from '@ja/ui';
  import { BLIND_GRANDE, type CartaPoquer } from '@ja/nucleo-cartas/poquer';
  import { limitesF as limites, maxTroca, poteF as pote, type AcaoFechado, type VisaoFechado } from '@ja/nucleo-cartas/poquer-fechado';
  import { sentir } from '../../../lib/sensacao.ts';
  import Carta from '../Carta.svelte';

  interface Props {
    e: VisaoFechado;
    eu: number;
    nomes: string[];
    agir: (a: AcaoFechado) => void;
    ativo: boolean;
  }
  let { e, eu, nomes, agir, ativo }: Props = $props();
  const nome = (s: number) => (s === eu ? 'Você' : nomes[s] ?? `Jogador ${s + 1}`);
  const carta = (c: CartaPoquer) => ({ n: c.n, v: c.v === 14 ? 1 : c.v, aberta: true });
  const verso = { n: 0, v: 1, aberta: false };
  const minhaVez = $derived(ativo && e.vez === eu && e.vencedor === null);
  const l = $derived(limites(e, eu));
  const total = $derived(pote(e));
  /** Logo depois de uma mão, antes de qualquer jogada da próxima: mostra como acabou. */
  const resultado = $derived(e.ultima === null && e.ultimaMao ? e.ultimaMao : null);
  // Levou o pote: retorno na hora (o fim da partida tem o dele).
  const ganheiMao = $derived(!!resultado?.ganhos.some((g) => g.assento === eu) && e.vencedor === null);
  $effect(() => { if (ganheiMao) sentir('acerto'); });
  const mostrada = (s: number) => resultado?.mostradas.find((m) => m.assento === s);
  const outros = $derived(Array.from({ length: e.jogadores }, (_, i) => (eu + i) % e.jogadores).filter((s) => s !== eu));
  const situacao = (s: number) => (e.fora[s] ? 'Fora' : e.largou[s] ? 'Largou' : e.fichas[s] === 0 && e.total[s] > 0 ? 'Tudo' : '');
  const trocouTexto = (s: number) => (e.trocou[s] < 0 ? '' : e.trocou[s] === 0 ? 'ficou com a mão' : `trocou ${e.trocou[s]}`);
  const naTroca = $derived(minhaVez && e.fase === 'troca');
  let marcadas = $state<number[]>([]);
  $effect(() => { if (!naTroca) marcadas = []; });
  const minhasCartas = $derived(Array.isArray(e.cartas[eu]) ? e.cartas[eu] : []);
  function marcar(k: number) {
    if (!naTroca) return;
    if (marcadas.includes(k)) marcadas = marcadas.filter((x) => x !== k);
    else if (marcadas.length < maxTroca(minhasCartas, [...marcadas, k])) marcadas = [...marcadas, k];
  }
  const FASES = { aposta1: 'Primeira rodada de apostas', troca: 'Troca', aposta2: 'Segunda rodada de apostas' };
  const pequenoBotao = (s: number) => s === e.botao;

  let apostando = $state(false);
  let valor = $state(0);
  $effect(() => { if (!minhaVez) apostando = false; });
  function abrirAposta() { valor = Math.min(l.maximo, Math.max(l.minimo, l.max + Math.round(total * 0.6 / 10) * 10)); apostando = true; }
  const rapidos = $derived([
    { t: '½ pote', v: l.max + Math.round(total / 2 / 10) * 10 },
    { t: 'Pote', v: l.max + total },
    { t: 'Tudo', v: l.maximo },
  ].map((x) => ({ ...x, v: Math.max(l.minimo, Math.min(l.maximo, x.v)) })));

  const recado = $derived.by(() => {
    if (e.vencedor !== null) return `${nome(e.vencedor)} ficou com todas as fichas`;
    if (resultado) {
      const g = resultado.ganhos.map((x) => `${nome(x.assento)} ganhou ${x.fichas}`).join(', ');
      const m = resultado.mostradas.find((x) => resultado.ganhos.some((g) => g.assento === x.assento));
      return m ? `${g} com ${m.nome.toLowerCase()}` : g;
    }
    if (naTroca) return `Toque nas cartas que quer trocar (até ${maxTroca(minhasCartas, marcadas)})`;
    if (e.ultima) return `${nome(e.ultima.assento)}: ${e.ultima.texto.toLowerCase()}${e.vez === eu ? ' · sua vez' : ''}`;
    return e.vez === eu ? 'Sua vez' : `Vez de ${nome(e.vez)}`;
  });
</script>

<div class="ja-poquer ja-fechado">
  <div class="ja-truco-feltro ja-poquer-feltro">
    <div class="ja-poquer-outros" data-muitos={outros.length > 3 || undefined} style:--cols={outros.length === 5 || outros.length === 6 ? 3 : 4}>
      {#each outros as s (s)}
        {const m = $derived(mostrada(s))}
        <div class="ja-poquer-lugar" data-vez={(e.vez === s && e.vencedor === null) || undefined} data-fora={(e.fora[s] || e.largou[s]) || undefined}>
          <span class="ja-poquer-nome">{#if pequenoBotao(s)}<span class="ja-poquer-botao" title="Botão">B</span>{/if}{nome(s)}</span>
          <div class="ja-poquer-cartinhas" data-vazia={(!m && outros.length > 3) || undefined}>
            {#if m}
              {#each m.cartas as c, k (k)}<Carta carta={carta(c)} />{/each}
            {:else if !e.fora[s] && !e.largou[s] && outros.length <= 3}
              {#each Array(5) as _, k (k)}<Carta carta={verso} />{/each}
            {/if}
          </div>
          <span class="ja-poquer-fichas"><span class="ja-cassino-moeda" aria-hidden="true"></span>{e.fichas[s]}</span>
          <span class="ja-poquer-aposta">{situacao(s) || (e.apostas[s] ? `aposta ${e.apostas[s]}` : trocouTexto(s))}</span>
        </div>
      {/each}
    </div>

    <div class="ja-poquer-centro">
      <span class="ja-poquer-pote">Pote <strong>{resultado ? resultado.pote : total}</strong></span>
      <span class="ja-fechado-fase">{resultado ? 'Fim da mão' : FASES[e.fase]}</span>
    </div>

    <div class="ja-truco-recado" aria-live="polite"><span class="ja-cassino-faixa">{recado}</span></div>

    <div class="ja-poquer-eu" data-vez={minhaVez || undefined}>
      <div class="ja-poquer-minhas">
        {#each minhasCartas as c, k (`${e.numero}-${k}-${c.n}-${c.v}`)}
          <button class="ja-fechado-carta" type="button" disabled={!naTroca} aria-pressed={marcadas.includes(k)} aria-label="Marcar para trocar" onclick={() => marcar(k)}><Carta carta={carta(c)} /></button>
        {/each}
      </div>
      <div class="ja-poquer-meus">
        <span class="ja-poquer-fichas"><span class="ja-cassino-moeda" aria-hidden="true"></span><strong>{e.fichas[eu]}</strong></span>
        {#if pequenoBotao(eu)}<span class="ja-poquer-botao" title="Botão">B</span>{/if}
        <span class="ja-poquer-aposta">{situacao(eu) || (e.apostas[eu] ? `aposta ${e.apostas[eu]}` : '')}</span>
      </div>
    </div>
  </div>

  <div class="ja-cassino-acoes">
    {#if naTroca}
      <div class="ja-cassino-botoes">
        <button class="botao botao-primario" type="button" onclick={() => agir({ tipo: 'trocar', cartas: marcadas })}><Icone nome="refresh" /><span>{marcadas.length ? `Trocar ${marcadas.length}` : 'Ficar com a mão'}</span></button>
      </div>
    {:else if minhaVez && apostando}
      <div class="ja-poquer-valor">
        <input class="ja-poquer-deslizar" type="range" min={l.minimo} max={l.maximo} step={BLIND_GRANDE / 2} bind:value={valor} aria-label="Valor da aposta" />
        <span class="ja-numero">{valor}</span>
      </div>
      <div class="ja-cassino-botoes ja-poquer-rapidos">
        {#each rapidos as r (r.t)}<button class="botao" type="button" aria-pressed={valor === r.v} onclick={() => (valor = r.v)}>{r.t}</button>{/each}
      </div>
      <div class="ja-cassino-botoes">
        <button class="botao" type="button" onclick={() => (apostando = false)}><Icone nome="x" /><span>Voltar</span></button>
        <button class="botao botao-primario" type="button" onclick={() => agir({ tipo: 'apostar', ate: valor })}><Icone nome="coins" /><span>{valor >= l.maximo ? 'Tudo' : l.max ? 'Aumentar' : 'Apostar'} {valor}</span></button>
      </div>
    {:else if minhaVez}
      <div class="ja-cassino-botoes">
        {#if l.pagar > 0}
          <button class="botao" type="button" onclick={() => agir({ tipo: 'largar' })}><Icone nome="x" /><span>Largar</span></button>
          <button class="botao botao-primario" type="button" onclick={() => agir({ tipo: 'pagar' })}><Icone nome="check" /><span>{l.pagar >= e.fichas[eu] ? 'Tudo' : 'Pagar'} {l.pagar}</span></button>
        {:else}
          <button class="botao botao-primario" type="button" onclick={() => agir({ tipo: 'passar' })}><Icone nome="check" /><span>Passar</span></button>
        {/if}
        {#if l.maximo > l.max && l.pagar < e.fichas[eu]}
          <button class="botao" type="button" onclick={abrirAposta}><Icone nome="arrow-up" /><span>{l.max ? 'Aumentar' : 'Apostar'}</span></button>
        {/if}
      </div>
    {:else}
      <div class="ja-cassino-botoes"><button class="botao" type="button" disabled><Icone nome="hourglass" /><span>{e.vencedor !== null ? 'Fim de partida' : e.fora[eu] ? 'Você está fora' : e.largou[eu] ? 'Você largou esta mão' : 'Esperando'}</span></button></div>
    {/if}
  </div>
</div>
