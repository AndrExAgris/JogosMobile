<script lang="ts">
  /*
   * Mesa do Truco, a mesma no jogo local e no multiplayer: placar (nós × eles), valor da mão e
   * rodadas no alto; os outros jogadores em volta (cartas viradas); vira e cartas da rodada no
   * meio; a mão de quem está vendo embaixo; ações (truco, aceitar, correr...) no pé.
   */
  import { Icone } from '@ja/ui';
  import { NOME_CANTO, cantosPossiveis, florAPedir, respostasCanto, forcaJogada, manilhaDa, nomePedido, regrasDe, varianteDe, podeCobrir, podePedir, proximoValor, timeDe, vezTruco, type AcaoTruco, type EstadoTruco, type CartaTruco, type Jogada, type VisaoTruco } from '@ja/nucleo-cartas/truco';
  import CartaEspanhola from './CartaEspanhola.svelte';

  interface Props {
    e: VisaoTruco;
    /** Assento de quem está vendo. */
    eu: number;
    nomes: string[];
    agir: (a: AcaoTruco) => void;
    /** Pode agir agora (falso enquanto o computador pensa ou o aparelho está passando). */
    ativo: boolean;
    /** Esconde a própria mão (jogo passando o aparelho). */
    escondida?: boolean;
  }
  let { e, eu, nomes, agir, ativo, escondida = false }: Props = $props();

  const n = $derived(e.jogadores);
  /** Posição na mesa de cada assento, vista por quem joga: baixo, direita, cima, esquerda. */
  const posicao = (s: number) => (n === 2 ? (s === eu ? 'baixo' : 'cima') : (['baixo', 'direita', 'cima', 'esquerda'] as const)[(s - eu + 4) % 4]);
  const meu = $derived(timeDe(eu));
  const nos = $derived(e.pontos[meu]);
  const eles = $derived(e.pontos[1 - meu]);
  const vez = $derived(vezTruco(e));
  const minhaVez = $derived(ativo && vez === eu);
  const especial = $derived(regrasDe(e).especial);
  /** Cantos do gaudério: só olham as cartas de quem está vendo, que a visão traz. */
  const cantos = $derived(minhaVez && varianteDe(e) === 'gauderio' && Array.isArray(e.maos[eu]) ? cantosPossiveis(e as EstadoTruco, eu) : []);
  const respostas = $derived(minhaVez && e.canto && Array.isArray(e.maos[eu]) ? respostasCanto(e as EstadoTruco, eu) : []);
  const pedirFlorA = $derived(minhaVez && Array.isArray(e.maos[eu]) ? florAPedir(e as EstadoTruco, eu) : []);
  const minhaMao = $derived(Array.isArray(e.maos[eu]) ? (e.maos[eu] as CartaTruco[]) : []);
  /** Próxima carta sai coberta (virada para baixo, não vale nada). Desliga sozinho depois de jogar. */
  let cobrir = $state(false);
  $effect(() => { if (!minhaVez || !podeCobrir(e) || e.pedido || e.onze) cobrir = false; });
  function jogar(c: CartaTruco) { const coberta = cobrir; cobrir = false; agir({ tipo: 'jogar', carta: c, ...(coberta ? { coberta: true } : {}) }); }
  const nome = (s: number) => (s === eu ? 'Você' : nomes[s] ?? `Jogador ${s + 1}`);
  const time = (t: number | null) => (t === null ? '' : t === meu ? (n === 4 ? 'Nós' : 'Você') : n === 4 ? 'Eles' : nome(1 - eu));

  /** Cartas no meio: a rodada atual ou, entre rodadas, a última fechada (apagada). */
  const meio = $derived.by((): { jogadas: Jogada[]; antiga: boolean } => {
    if (e.mesa.length) return { jogadas: e.mesa, antiga: false };
    if (e.rodadas.length && e.ultimaRodada) return { jogadas: e.ultimaRodada.jogadas, antiga: true };
    const ult = e.ultimaMao?.jogadas.at(-1);
    if (!e.rodadas.length && ult) return { jogadas: ult, antiga: true };
    return { jogadas: [], antiga: false };
  });
  const maisForte = $derived.by(() => {
    if (!meio.jogadas.length) return -1;
    const m = meio.antiga && !e.mesa.length && !e.rodadas.length ? (e.ultimaMao?.vira ? manilhaDa(e.ultimaMao.vira) : e.manilha) : e.manilha;
    const fs = meio.jogadas.map((j) => forcaJogada(j, m, e.variante));
    const max = Math.max(...fs);
    return fs.filter((f) => f === max).length === 1 ? meio.jogadas[fs.indexOf(max)].assento : -1;
  });

  const recado = $derived.by(() => {
    if (e.vencedor !== null) return `${time(e.vencedor)} ${e.vencedor === meu && n === 2 ? 'venceu' : e.vencedor === meu ? 'vencemos' : n === 4 ? 'venceram' : 'venceu'} a partida`;
    if (e.canto) {
      const c = NOME_CANTO[e.canto.cantos.at(-1)!];
      if (e.canto.mostrada) return e.canto.responde === eu ? `${nome(e.canto.de)} também tem flor. Aumentar ou deixar assim?` : `${nome(e.canto.de)} também tem flor. ${nome(e.canto.responde)} decide se aumenta…`;
      return e.canto.responde === eu ? `${nome(e.canto.de)} cantou ${c}!` : `${nome(e.canto.de)} cantou ${c}. ${nome(e.canto.responde)} responde…`;
    }
    if (e.pedido) {
      const pede = nomePedido(e, e.pedido.valor);
      return e.pedido.responde === eu ? `${nome(e.pedido.de)} pediu ${pede}!` : `${nome(e.pedido.de)} pediu ${pede}. ${nome(e.pedido.responde)} responde…`;
    }
    if (e.onze) return e.onze.time === meu ? `${especial!.nome}: jogar (vale ${especial!.vale}) ou correr (eles marcam ${especial!.corre})?` : `${especial!.nome}: ${time(e.onze.time)} ${n === 4 ? 'decidem' : 'decide'} se joga.`;
    if (!e.mesa.length && !e.rodadas.length && e.ultimaMao) {
      const u = e.ultimaMao;
      const flor = (u.flores ?? []).map((f) => `${f.escondeu ? `${nome(f.alvo)} escondeu a flor` : 'Não havia flor'}: ${time(f.time)} +${f.pontos}. `).join('');
      return flor + (u.time === null ? `${u.motivo}: ninguém marcou` : `${u.motivo}: ${time(u.time)} +${u.pontos}`);
    }
    if (!e.mesa.length && e.ultimaRodada) return e.ultimaRodada.time === -1 ? 'A rodada empatou' : `${time(e.ultimaRodada.time)} ${e.ultimaRodada.time === meu && n === 4 ? 'levamos' : e.ultimaRodada.time === meu ? 'levou' : n === 4 ? 'levaram' : 'levou'} a rodada`;
    if (e.ferro && !e.mesa.length && !e.rodadas.length) return `Mão de ferro: ninguém vê as cartas. ${vez === eu ? 'Escolha uma' : `Vez de ${nome(vez ?? 0)}`}`;
    return vez === eu ? 'Sua vez' : `Vez de ${nome(vez ?? 0)}`;
  });
  const parceiro = $derived(n === 4 ? (eu + 2) % 4 : -1);
  const outros = $derived(Array.from({ length: n }, (_, i) => i).filter((s) => s !== eu));
</script>

{#snippet abrirCantos()}
  {#if cantos.length}
    <div class="ja-cassino-botoes ja-truco-cantos">
      {#each cantos as c (c)}<button class="botao" type="button" onclick={() => agir({ tipo: 'canto', canto: c })}><span>{NOME_CANTO[c]}</span></button>{/each}
    </div>
  {/if}
  {#if pedirFlorA.length}
    <div class="ja-cassino-botoes ja-truco-cantos">
      {#each pedirFlorA as s (s)}<button class="botao" type="button" onclick={() => agir({ tipo: 'pecoFlor', alvo: s })}><span>Peço flor{n === 4 ? ` a ${nome(s)}` : ''}</span></button>{/each}
    </div>
  {/if}
{/snippet}

<div class="ja-truco">
  <div class="ja-truco-feltro">
    <div class="ja-truco-topo">
      <span class="ja-truco-placar" aria-label="{n === 4 ? 'Nós' : 'Você'} {nos}, {n === 4 ? 'eles' : nome(1 - eu)} {eles}">
        <span><small>{n === 4 ? 'Nós' : 'Você'}</small><strong>{nos}</strong></span>
        <span><small>{n === 4 ? 'Eles' : nome(1 - eu)}</small><strong>{eles}</strong></span>
      </span>
      <span class="ja-truco-info">
        <span class="ja-truco-valor">Vale {e.valor} <small>até {regrasDe(e).meta}</small></span>
        <span class="ja-truco-rodadas" aria-label="Rodadas">
          {#each [0, 1, 2] as k (k)}
            {const r = $derived(e.rodadas[k])}
            <span class="ja-truco-rodada" data-r={r === undefined ? undefined : r === -1 ? 'empate' : r === meu ? 'nos' : 'eles'}></span>
          {/each}
        </span>
      </span>
    </div>

    {#if varianteDe(e) === 'gauderio'}
      <p class="ja-truco-canto" aria-live="polite">{#if e.ultimoCanto}{e.ultimoCanto.texto}. {time(e.ultimoCanto.time)} +{e.ultimoCanto.pontos}.{:else}Envido e flor em aberto.{/if}{#each e.pedidosFlor ?? [] as p (p.alvo)}<span> {nome(p.de)} pediu flor a {p.alvo === eu ? 'você' : nome(p.alvo)}: acerta no fim da mão.</span>{/each}</p>
    {/if}

    <div class="ja-truco-mesa">
      {#each outros as s (s)}
        <div class="ja-truco-lugar" data-pos={posicao(s)} data-vez={vez === s || undefined}>
          <span class="ja-truco-nome">{#if s === parceiro}<Icone nome="users" pequeno />{/if}{nome(s)}</span>
          <div class="ja-truco-viradas">
            {#if Array.isArray(e.maos[s])}
              {#each e.maos[s] as c, k (k)}<CartaEspanhola carta={c} />{/each}
            {:else}
              {#each Array(e.maos[s] as number) as _, k (k)}<CartaEspanhola />{/each}
            {/if}
          </div>
        </div>
      {/each}
      <div class="ja-truco-centro">
        {#each meio.jogadas as j (`${j.assento}-${j.carta.n}-${j.carta.v}`)}
          <div class="ja-truco-jogada" data-pos={posicao(j.assento)}><CartaEspanhola carta={j.coberta ? null : j.carta} rotulo={j.coberta ? 'Carta coberta' : undefined} apagada={meio.antiga} destaque={j.assento === maisForte && meio.jogadas.length > 1} /></div>
        {/each}
      </div>
      {#if e.vira}
        <div class="ja-truco-vira" aria-label="Vira e manilha">
          <CartaEspanhola carta={e.vira} />
          <small>Manilha: {e.manilha === 1 ? 'Ás' : e.manilha}</small>
        </div>
      {/if}
    </div>

    <div class="ja-truco-recado" aria-live="polite"><span class="ja-cassino-faixa">{recado}</span></div>

    <div class="ja-truco-mao">
      {#if typeof e.maos[eu] === 'number'}
        {#each Array(e.maos[eu]) as _, k (k)}<CartaEspanhola rotulo="Carta {k + 1}, sem ver" desabilitada={!minhaVez} aoTocar={() => agir({ tipo: 'cega', indice: k })} />{/each}
      {:else if escondida}
        {#each minhaMao as _, k (k)}<CartaEspanhola />{/each}
      {:else}
        {#each minhaMao as c (`${c.n}-${c.v}`)}
          <CartaEspanhola carta={c} desabilitada={!minhaVez || !!e.pedido || !!e.onze || !!e.canto} aoTocar={() => jogar(c)} />
        {/each}
      {/if}
    </div>
  </div>

  <div class="ja-cassino-acoes">
    {#if minhaVez && !escondida}
      {#if e.onze}
        <div class="ja-cassino-botoes">
          <button class="botao" type="button" onclick={() => agir({ tipo: 'onze', joga: false })}><Icone nome="run" /><span>Correr</span></button>
          <button class="botao botao-primario" type="button" onclick={() => agir({ tipo: 'onze', joga: true })}><Icone nome="cards" /><span>Jogar (vale {especial!.vale})</span></button>
        </div>
      {:else if e.canto}
        {@render abrirCantos()}
        <div class="ja-cassino-botoes">
          {#if respostas.includes('naoQuero')}<button class="botao" type="button" onclick={() => agir({ tipo: 'naoQuero' })}>{#if respostas.length < 3}<Icone nome="x" />{/if}<span>{e.canto.cantos[0] === 'flor' ? 'Me achico' : 'Não quero'}</span></button>{/if}
          {#if respostas.includes('boa')}<button class={['botao', respostas.length === 1 && 'botao-primario']} type="button" onclick={() => agir({ tipo: 'boa' })}><span>É boa</span></button>{/if}
          {#if respostas.includes('quero')}<button class="botao botao-primario" type="button" onclick={() => agir({ tipo: 'quero' })}>{#if respostas.length < 3}<Icone nome="check" />{/if}<span>{e.canto.mostrada ? 'Deixar assim' : e.canto.cantos.at(-1) === 'flor' ? 'Tenho flor' : 'Quero'}</span></button>{/if}
        </div>
      {:else if e.pedido}
        {const prox = $derived(proximoValor(e, e.pedido.valor))}
        {@render abrirCantos()}
        <div class="ja-cassino-botoes">
          <button class="botao" type="button" onclick={() => agir({ tipo: 'correr' })}><Icone nome="run" /><span>Correr</span></button>
          {#if prox}<button class="botao" type="button" onclick={() => agir({ tipo: 'aumentar' })}><Icone nome="arrow-up" /><span>{nomePedido(e, prox)}!</span></button>{/if}
          <button class="botao botao-primario" type="button" onclick={() => agir({ tipo: 'aceitar' })}><Icone nome="check" /><span>Aceitar</span></button>
        </div>
      {:else}
        {@render abrirCantos()}
        <div class="ja-cassino-botoes">
          {#if varianteDe(e) === 'gauderio'}<button class="botao" type="button" onclick={() => agir({ tipo: 'baralho' })}><Icone nome="run" /><span>Ir ao baralho</span></button>{/if}
          {#if podeCobrir(e)}<button class="botao" type="button" aria-pressed={cobrir} data-ligado={cobrir || undefined} onclick={() => (cobrir = !cobrir)}><Icone nome={cobrir ? 'eye-off' : 'eye'} /><span>{cobrir ? 'Coberta' : 'Cobrir'}</span></button>{/if}
          <button class="botao botao-primario" type="button" disabled={!podePedir(e, eu)} onclick={() => agir({ tipo: 'truco' })}><Icone nome="flame" /><span>{proximoValor(e, e.valor) ? `${nomePedido(e, proximoValor(e, e.valor)!)}!` : 'Truco!'}</span></button>
        </div>
      {/if}
    {:else}
      <div class="ja-cassino-botoes"><button class="botao" type="button" disabled><Icone nome="hourglass" /><span>{e.vencedor !== null ? 'Fim de partida' : 'Esperando'}</span></button></div>
    {/if}
  </div>
</div>
