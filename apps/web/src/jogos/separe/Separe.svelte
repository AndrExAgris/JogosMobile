<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { CAPACIDADE, despejar, type dicaSepare, podeDespejar, resolvido, type Tubos } from '@ja/nucleo-estado/separe';
  import Casca from '../../lib/jogo/Casca.svelte';
  import CampoPersonalizado from '../../lib/jogo/CampoPersonalizado.svelte';
  import { Personalizado } from '../../lib/jogo/personalizado.svelte.ts';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { gerarNoFundo } from '../../lib/jogo/gerar.ts';
  import { avisar } from '../../lib/aviso.svelte.ts';
  import { sentir, tremer } from '../../lib/sensacao.ts';

  const s = new Sessao<{ cores: number }, Tubos>('separe');
  const OPCOES = [
    { id: '5', titulo: 'Fácil', descricao: '5 cores, 2 tubos vazios' },
    { id: '6', titulo: 'Médio', descricao: '6 cores, 2 tubos vazios' },
    { id: '8', titulo: 'Difícil', descricao: '8 cores, 2 tubos vazios' },
  ];
  const COMO = [
    'Separe as cores: no fim, cada tubo tem uma cor só.',
    'Toque num tubo e depois em outro para despejar a camada de cima. Só dá para despejar num tubo vazio ou com a mesma cor em cima, e cada tubo leva quatro camadas.',
    'Tubo cheio com uma cor só fica fechado e não mexe mais.',
    'Difícil distinguir as cores? Em Opções, ligue os símbolos: cada cor ganha o seu.',
    'Travou? A dica mostra de qual tubo para qual despejar, ou avisa se dali não há mais saída.',
  ];

  let origem = $state(-1);
  /** Dica à vista (de, para) e o resto do caminho achado: quem segue a dica recebe a continuação dele, sem voltar atrás. */
  let pedida = $state.raw<{ estado: Tubos; lance: [number, number] } | null>(null);
  /** Só vale para o tabuleiro em que foi pedida (jogar, desfazer ou reiniciar apaga). */
  const dica = $derived(pedida && pedida.estado === s.estado ? pedida.lance : null);
  let plano: { tubos: string; lances: [number, number][] } | null = null;
  let procurando = $state(false);
  const chave = (t: Tubos) => JSON.stringify(t);
  async function pedirDica() {
    const agora = s.estado;
    if (!agora || s.terminou || procurando) return;
    origem = -1;
    if (plano?.tubos !== chave(agora) || !plano.lances.length) {
      procurando = true;
      const r = await gerarNoFundo<ReturnType<typeof dicaSepare>>('dicaSepare', () => [$state.snapshot(agora)]).catch(() => null);
      procurando = false;
      if (s.estado !== agora) return;
      if (r === 'sem-saida') { sentir('erro'); avisar('Daqui não dá mais para separar tudo. Desfaça algumas jogadas.'); return; }
      if (!r) { avisar('Não achei uma dica daqui. Desfaça uma jogada e tente de novo.'); return; }
      plano = { tubos: chave(agora), lances: r };
    }
    pedida = { estado: agora, lance: plano.lances[0] };
  }
  /** Há despejo que muda alguma coisa? (Uma cor só para um tubo vazio não muda.) */
  const temJogada = (t: Tubos) => t.some((a, i) => !fechado(a) && t.some((b, j) => podeDespejar(t, i, j) && (b.length > 0 || a.some((c) => c !== a[0]))));

  const pers = new Personalizado('separe', 3, 9, 7);
  function escolher(op: string) {
    const cores = pers.tamanho(Number(op));
    const id = String(cores);
    origem = -1;
    plano = null;
    void s.comecar(id, OPCOES.find((o) => o.id === id)?.titulo ?? `${cores} cores`, async () => ({
      quebra: { cores },
      estado: await gerarNoFundo<Tubos>('separe', () => [cores, 2, sementeNova()]),
    }));
  }

  const fechado = (t: number[]) => t.length === CAPACIDADE && t.every((c) => c === t[0]);

  function tocar(i: number) {
    if (!s.estado || s.terminou || fechado(s.estado[i])) return;
    if (origem < 0) { if (s.estado[i].length) origem = i; return; }
    if (origem === i) { origem = -1; return; }
    if (!podeDespejar(s.estado, origem, i)) { sentir('erro'); tremer(document.querySelectorAll<HTMLElement>('.ja-tubo')[i]); origem = s.estado[i].length ? i : -1; return; }
    const novo = despejar(s.estado, origem, i);
    const [de, para] = plano?.lances[0] ?? [];
    plano = plano && plano.tubos === chave(s.estado) && de === origem && para === i ? { tubos: chave(novo), lances: plano.lances.slice(1) } : null;
    sentir(fechado(novo[i]) ? 'acerto' : 'peca');
    origem = -1;
    s.mudar(novo);
    if (resolvido(novo)) void s.terminar('vitoria');
    else if (!temJogada(novo)) avisar('Não há mais o que despejar. Desfaça algumas jogadas.');
  }

  /*
   * Símbolos nas camadas (25/12/2026), para quem confunde as cores: um por cor, formas bem diferentes entre
   * si. Desligados de fábrica; a escolha fica no aparelho e vale na hora, também com a partida aberta.
   */
  const SIMBOLOS = [
    'M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18z', // círculo
    'M12 2l10 19h-20z', // triângulo
    'M4 4h16v16h-16z', // quadrado
    'M12 1l3.2 7.3 7.8.8-5.9 5.2 1.7 7.7-6.8-4-6.8 4 1.7-7.7-5.9-5.2 7.8-.8z', // estrela
    'M9 2h6v7h7v6h-7v7h-6v-7h-7v-6h7z', // mais
    'M12 1l9 11-9 11-9-11z', // losango
    'M2 8h20v8h-20z', // barra
    'M4.5 1.5l7.5 7.5 7.5-7.5 3 3-7.5 7.5 7.5 7.5-3 3-7.5-7.5-7.5 7.5-3-3 7.5-7.5-7.5-7.5z', // xis
    'M17 2a10 10 0 1 0 0 20a13 13 0 0 1 0-20z', // lua
  ];
  const CHAVE_SIMBOLOS = 'ja-separe-simbolos';
  let simbolos = $state(false);
  try { simbolos = localStorage.getItem(CHAVE_SIMBOLOS) === '1'; } catch { /* sem armazenamento local */ }
  function mudarSimbolos() {
    try { localStorage.setItem(CHAVE_SIMBOLOS, simbolos ? '1' : '0'); } catch { /* sem armazenamento local */ }
  }
  /** Texto do botão de opções: o tamanho próprio e os símbolos, quando ligados. */
  const resumo = $derived([pers.ativo ? pers.resumo((n) => `${n} cores`) : '', simbolos ? 'Símbolos' : ''].filter(Boolean).join(', ') || 'Ajustar');

  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Separe as Cores" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Nível" tituloExtras="Opções" resumoExtras={resumo}>
  {#snippet depoisDaEscolha()}
    <CampoPersonalizado p={pers} rotulo="Número de cores" formato={(n) => `${n} cores`} />
    <label class="linha-config">
      <span class="linha-texto"><span class="linha-titulo">Símbolos nas cores</span><span class="linha-descricao">Uma forma em cada cor, para quem confunde os tons</span></span>
      <input class="interruptor" type="checkbox" role="switch" bind:checked={simbolos} onchange={mudarSimbolos}>
    </label>
  {/snippet}
  {#snippet rodape()}
    <button class="botao" type="button" disabled={!!s.terminou || procurando} aria-busy={procurando} onclick={pedirDica}><Icone nome="bulb" /><span>Dica</span></button>
    <button class="botao ja-botao-alternar" type="button" aria-pressed={simbolos} onclick={() => { simbolos = !simbolos; mudarSimbolos(); }}><Icone nome="triangle-square-circle" /><span>Símbolos</span></button>
  {/snippet}
  {#if s.estado}
    <div class="ja-tubos">
      {#each s.estado as tubo, i (i)}
        <!-- Área de toque maior que o tubo (cobre o vão entre os tubos e a folga acima); a jogada vale no
             pointerdown, para um dedo que desliza um pouco não perder o toque (pedido de 22/12/2026). -->
        <button type="button" class="ja-tubo-alvo" disabled={fechado(tubo)} aria-label="Tubo {i + 1}: {tubo.length ? tubo.map((c) => c + 1).join(', ') : 'vazio'}"
          onpointerdown={(ev) => { if (ev.pointerType !== 'mouse' || ev.button === 0) tocar(i); }}
          onclick={(ev) => { if (ev.detail === 0) tocar(i); }}>
          <span class="ja-tubo" data-selecionado={origem === i || undefined} data-dica={dica?.[0] === i ? 'de' : dica?.[1] === i ? 'para' : undefined} data-fechado={fechado(tubo) || undefined}>
            {#each Array(CAPACIDADE) as _, k (k)}
              {const c = $derived(tubo[CAPACIDADE - 1 - k])}
              {#if c !== undefined}
                <span class="ja-camada ja-cor-{c}" data-topo={k === CAPACIDADE - tubo.length || undefined}>{#if simbolos}<svg class="simbolo" viewBox="0 0 24 24" aria-hidden="true"><path d={SIMBOLOS[c % SIMBOLOS.length]} /></svg>{/if}</span>
              {:else}
                <span class="ja-camada-vazia"></span>
              {/if}
            {/each}
          </span>
        </button>
      {/each}
    </div>
  {/if}
</Casca>

<style>
  .simbolo { display: block; width: 100%; height: 62%; fill: var(--peca-sobre); opacity: 0.9; }
  :global(.ja-camada):has(> .simbolo) { display: grid; place-items: center; }
</style>
