<script lang="ts">
  /*
   * Imagem da pergunta: a bandeira (flag-icons, MIT) ou o contorno do país (Natural Earth 1:10m,
   * domínio público). A base de países só é carregada quando sai uma pergunta com imagem.
   */
  interface Props { tipo: 'bandeira' | 'contorno'; pais: string }
  let { tipo, pais }: Props = $props();

  const geo = import('@ja/geo/paises');
  const bandeiras = import('../geo/bandeiras.ts');

  async function desenho(id: string) {
    const { carregarContornos, pais: dados } = await geo;
    if (tipo === 'bandeira') return { url: (await bandeiras).bandeira(dados(id).iso2) };
    const c = (await carregarContornos())[id];
    if (!c) return { vb: '0 0 1 1', d: '' };
    const [w, h] = c.caixa;
    const m = Math.max(w, h) * 0.08;
    return { vb: `${-m} ${-m} ${w + 2 * m} ${h + 2 * m}`, d: c.d };
  }
</script>

<div class="ja-pergunta-imagem">
  {#await desenho(pais) then r}
    {#if 'url' in r}
      <img class="ja-pergunta-bandeira" src={r.url} alt="Bandeira de um país" />
    {:else}
      <svg class="ja-silhueta ja-pergunta-contorno" viewBox={r.vb} role="img" aria-label="Contorno de um país"><path d={r.d} /></svg>
    {/if}
  {/await}
</div>
