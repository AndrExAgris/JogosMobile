<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { contarDamas, jogarDamas, lancesDamas, novasDamas, type EstadoDamas } from '@ja/nucleo-tabuleiro/damas';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { deslizarPecas } from '../../lib/jogo/deslize.svelte.ts';
  import { arrastarPeca } from '../../lib/jogo/arrastarPeca.ts';
  import { avisar } from '../../lib/aviso.svelte.ts';
  import Mesa from '../../lib/jogo/Mesa.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { usarComputador } from '../../lib/jogo/computador.svelte.ts';
  import { nivelDoId, opcoesIA, type NivelIA } from '../../lib/jogo/ia.ts';

  /** Como no multiplayer: 20 lances seguidos só de damas, sem captura, dão empate (antes a partida não tinha fim). */
  const LIMITE_SO_DAMAS = 20;
  interface Estado extends EstadoDamas { soDamas?: number; ultimo?: number[] }
  const s = new Sessao<{ modo: string; ia?: NivelIA }, Estado>('damas', { semRelogio: true, semEstatisticas: true });
  const COMO = [
    'Regra brasileira. As peças andam uma casa na diagonal para a frente e capturam pulando a peça do outro, para a frente ou para trás.',
    'Capturar é obrigatório, e vale a lei da maioria: entre as capturas possíveis, faça a que toma mais peças. Numa captura em sequência, a peça continua pulando.',
    'Chegando à última linha, a peça vira dama: anda e captura em qualquer distância na diagonal. Vence quem deixar o outro sem lances. Vinte lances seguidos só de damas, sem captura, dão empate.',
  ];
  let selecionada = $state(-1);
  const OPCOES = [...opcoesIA('Você contra o computador, regra brasileira'), { id: '2', titulo: 'Dois jogadores', descricao: 'Regra brasileira, no mesmo aparelho' }];
  const ia = $derived(s.quebra?.ia);
  const nomes = $derived(ia ? ['Você', 'Computador'] : ['Jogador 1', 'Jogador 2']);
  type LanceD = ReturnType<typeof lancesDamas>[number];
  const pc = usarComputador<Estado, LanceD>({ jogo: 'damas', sessao: s, vez: (e) => e.vez === 2, aplicar: (l) => jogar(l) });
  function comecar(id: string) {
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => ({ quebra: { modo: id, ia: nivelDoId(id) }, estado: novasDamas() }));
  }
  function jogar(l: LanceD) {
    if (!s.estado) return;
    const soDamas = s.estado.casas[l.de] >= 3 && !l.capturadas.length ? (s.estado.soDamas ?? 0) + 1 : 0;
    const n: Estado = { ...jogarDamas(s.estado, l), soDamas, ultimo: [l.de, ...l.caminho] };
    selecionada = -1;
    s.mudar(n);
    if (n.vencedor) void s.terminar(ia && n.vencedor === 2 ? 'derrota' : 'vitoria');
    else if (soDamas >= LIMITE_SO_DAMAS) void s.terminar('empate');
  }
  const deslizar = deslizarPecas<number>({ casas: () => s.estado?.casas, lado: (p) => p % 2, parado: () => arrasto.soltou() });
  const arrasto = arrastarPeca({ pode: (k) => !s.terminou && !(ia && s.estado?.vez === 2) && origens.has(k), pegar: (k) => (selecionada = k), soltar: (k) => tocar(k) });
  const lances = $derived(s.estado ? lancesDamas(s.estado) : []);
  const origens = $derived(new Set(lances.map((l) => l.de)));
  const destinos = $derived(lances.filter((l) => l.de === selecionada));
  const contagem = $derived(s.estado ? contarDamas(s.estado) : [0, 0]);

  function tocar(i: number) {
    if (!s.estado || s.terminou || (ia && s.estado.vez === 2)) return;
    if (origens.has(i)) { selecionada = selecionada === i ? -1 : i; return; }
    const l = destinos.find((d) => d.caminho[d.caminho.length - 1] === i);
    if (!l && s.estado.casas[i] && s.estado.casas[i] % 2 === s.estado.vez % 2) avisar(lances[0]?.capturadas.length ? 'Captura obrigatória: jogue com a peça que toma mais.' : 'Essa peça não tem para onde andar.');
    if (!l) return;
    jogar(l);
  }
  const escura = (i: number) => ((i % 8) + Math.floor(i / 8)) % 2 === 1;
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Damas" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} aoDesfazer={pc.desfazer} tituloEscolha="Quem joga?" tituloFim={s.terminou === 'empate' ? 'Empate: 20 lances só de damas, sem captura.' : s.estado ? (ia ? (s.estado.vencedor === 1 ? 'Você venceu!' : 'O computador venceu.') : `Jogador ${s.estado.vencedor} venceu!`) : ''} textoFim="" semRelogio semDesfazer={!ia}>
  {#if s.estado}
    <Mesa ativa={!ia} {nomes} vez={s.terminou ? -1 : s.estado.vez - 1} pontos={contagem} pensando={pc.pensando} status={lances[0]?.capturadas.length && !s.terminou ? `Captura obrigatória (${lances[0].capturadas.length} ${lances[0].capturadas.length > 1 ? 'peças' : 'peça'}).` : ''}
      aoDesfazer={pc.desfazer} podeDesfazer={s.podeDesfazer && !s.terminou}>
    <div class="ja-centro">
      <div class="ja-tab ja-tab-grade" style="--ja-colunas:8" {@attach deslizar} {@attach arrasto.anexo}>
        {#each s.estado.casas as c, i (i)}
          <button
            type="button"
            class="ja-tab-casa"
            data-escura={escura(i) || undefined}
            data-selecionada={selecionada === i || undefined}
            data-pode={(lances[0]?.capturadas.length && origens.has(i) && !(ia && s.estado.vez === 2)) || undefined}
            data-ultimo={(s.estado.ultimo?.includes(i) && selecionada !== i) || undefined}
            aria-label="Casa {i + 1}{c ? `, ${c >= 3 ? 'dama' : 'peça'} do jogador ${c % 2 === 1 ? 1 : 2}` : ''}"
            onclick={() => tocar(i)}
          >
            {#if c}<span class="ja-disco ja-j{c % 2 === 1 ? 1 : 2}">{#if c >= 3}<Icone nome="crown" />{/if}</span>
            {:else if destinos.some((d) => d.caminho[d.caminho.length - 1] === i)}<span class="ja-alvo-ponto"></span>{/if}
          </button>
        {/each}
      </div>
    </div>
    </Mesa>
  {/if}
</Casca>
