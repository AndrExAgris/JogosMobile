<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { sementeNova } from '@ja/contrato';
  import { cardeal, distanciaBordas, distanciaCapitais, pais, rumo, seta, sortearPais, type Pais } from '@ja/geo/paises';
  import { sentir } from '../../lib/sensacao.ts';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import CampoPais from './CampoPais.svelte';
  import Mapa from './Mapa.svelte';

  interface Estado { palpites: { id: string; km: number }[] }
  const s = new Sessao<{ segredo: string; capitais?: boolean }, Estado>('pais-distancia', { pontuacao: (e) => -e.palpites.length });
  const OPCOES = [
    { id: 'n', titulo: 'Países', descricao: 'Distância entre as fronteiras' },
    { id: 'capitais', titulo: 'Só capitais', descricao: 'Distância entre as capitais' },
  ];
  const COMO = [
    'Descubra o país secreto. A cada palpite, o mapa pinta o país que você tentou: quanto mais forte a cor, mais perto ele está do segredo.',
    'A lista mostra a distância entre as fronteiras mais próximas (0 km quer dizer que fazem fronteira) e a direção em que fica o país secreto, pela seta e pelo ponto cardeal (do meio de um país ao meio do outro).',
    'No modo Só capitais, o segredo é uma capital: você digita capitais, o mapa marca onde cada uma fica, e a distância e a direção vão de uma cidade à outra, em linha reta.',
  ];
  const capitais = $derived(!!s.quebra?.capitais);
  const nome = (id: string) => (capitais ? pais(id).capital : pais(id).nome);
  const lugar = (id: string) => (capitais ? pais(id).capitalLatLon : pais(id).latlon);
  const nivel = (km: number) => (km === 0 ? 3 : km < 1000 ? 3 : km < 2500 ? 2 : km < 5000 ? 1 : 0);
  const ordenados = $derived([...(s.estado?.palpites ?? [])].sort((a, b) => a.km - b.km));
  const destaques = $derived(Object.fromEntries((s.estado?.palpites ?? []).map((p) => [p.id, p.id === s.quebra?.segredo ? 'certo' : `perto-${nivel(p.km)}`])));

  /** Onde fica cada capital tentada; no fim, também a do segredo. */
  const pontos = $derived(!capitais || !s.quebra || !s.estado ? [] : [...new Set([...s.estado.palpites.map((p) => p.id), ...(s.terminou ? [s.quebra.segredo] : [])])]
    .map((id) => ({ lat: lugar(id)[0], lon: lugar(id)[1], classe: id === s.quebra!.segredo ? 'segredo' : '' })));
  function comecar(id: string) {
    const so = id === 'capitais';
    // 'Mundo' é o nome guardado desde a primeira versão, de quando havia um modo só.
    void s.comecar(id, so ? 'Só capitais' : 'Mundo', () => ({ quebra: { segredo: sortearPais(sementeNova(), (p) => p.temForma && (!so || !!p.capital)).id, capitais: so }, estado: { palpites: [] } }));
  }

  function tentar(p: Pais) {
    if (!s.estado || !s.quebra || s.terminou) return;
    const km = p.id === s.quebra.segredo ? 0 : (capitais ? distanciaCapitais : distanciaBordas)(p.id, s.quebra.segredo);
    s.mudar({ palpites: [...s.estado.palpites, { id: p.id, km }] }, false);
    if (p.id === s.quebra.segredo) void s.terminar('vitoria');
    // Mais perto que todos os anteriores soa diferente de um palpite que não ajudou.
    else sentir(s.estado.palpites.slice(0, -1).every((x) => x.km > km) ? 'peca' : 'erro');
  }
  const desistir = () => s.estado && void s.terminar('derrota');
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="País pela Distância" comoJogar={COMO} opcoes={OPCOES} opcaoPadrao="n" tituloEscolha="Modo" aoEscolher={comecar} semDesfazer tituloFim={s.terminou === 'vitoria' ? 'Achou!' : `Era ${s.quebra ? nome(s.quebra.segredo) : ''}`} textoFim={s.estado ? `${s.estado.palpites.length} ${s.estado.palpites.length === 1 ? 'palpite' : 'palpites'}.${capitais && s.quebra ? ` ${nome(s.quebra.segredo)} é a capital de ${pais(s.quebra.segredo).nome}.` : ''}` : ''}>
  {#snippet faixa()}{#if s.estado}<span class="ja-placar-item"><span class="ja-numero">{s.estado.palpites.length}</span> {s.estado.palpites.length === 1 ? 'palpite' : 'palpites'}</span>{/if}{/snippet}
  {#if s.estado && s.quebra}
    <Mapa destaques={s.terminou ? { ...destaques, [s.quebra.segredo]: 'certo' } : destaques} {pontos} />
    {#if !s.terminou}
      <CampoPais campo={capitais ? 'capital' : 'nome'} usados={s.estado.palpites.map((p) => p.id)} aoEscolher={tentar} />
      {#if s.estado.palpites.length >= 5}<div class="ja-centro"><button class="botao botao-terciario" type="button" onclick={desistir}><span>Desistir e ver a resposta</span></button></div>{/if}
    {/if}
    <div class="ja-palpites">
      {#each ordenados as p (p.id)}
        <div class="ja-palpite" data-certo={p.id === s.quebra.segredo || undefined} data-ultimo={p.id === s.estado.palpites.at(-1)?.id || undefined}><span class="ja-palpite-nome">{nome(p.id)}</span><span class="ja-palpite-valor">{p.id === s.quebra.segredo ? 'é este!' : `${p.km.toLocaleString('pt-BR')} km`}</span>{#if p.id !== s.quebra.segredo}{const r = $derived(rumo(lugar(p.id), lugar(s.quebra.segredo)))}<span class="ja-rumo"><span class="ja-seta" aria-hidden="true">{seta(r)}</span>{cardeal(r)}</span>{/if}</div>
      {/each}
    </div>
  {/if}
</Casca>
