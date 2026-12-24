<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { resolvido, somas, type MarcaSumplete, type QuebraSumplete } from '@ja/nucleo-grade/sumplete';
  import Status from '../../lib/jogo/Status.svelte';
  import Casca from '../../lib/jogo/Casca.svelte';
  import CampoPersonalizado from '../../lib/jogo/CampoPersonalizado.svelte';
  import { Personalizado } from '../../lib/jogo/personalizado.svelte.ts';
  import { DicaPedida } from '../../lib/jogo/dicaCasas.svelte.ts';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { gerarNoFundo } from '../../lib/jogo/gerar.ts';
  import { gestosGrade } from '../../lib/jogo/gestos.ts';

  interface Estado { marcas: MarcaSumplete[] }
  const s = new Sessao<QuebraSumplete, Estado>('sumplete', { venceu: (q, e) => resolvido(q, e.marcas) });
  const TAMANHOS = [{ id: '5', titulo: 'Fácil', descricao: '5 × 5' }, { id: '6', titulo: 'Médio', descricao: '6 × 6' }, { id: '8', titulo: 'Difícil', descricao: '8 × 8' }];
  const pers = new Personalizado('sumplete', 3, 9, 5);
  const COMO = [
    'Cada linha e cada coluna tem uma soma-alvo, fora da grade. Apague números até que a soma dos que sobram bata com o alvo de todas as linhas e colunas.',
    'Exemplo: se a linha tem 1, 2 e 3 e o alvo é 4, apague o 2 e mantenha o 1 e o 3.',
    'Toque num número para apagá-lo; toque de novo para marcar que ele fica (com um círculo); mais uma vez para limpar. Segure num número sem marca para marcar direto que ele fica e, sem soltar, arraste pela linha ou coluna para marcar os outros. O alvo fica verde quando a soma bate.',
    'Toda grade tem uma única solução.',
    'Travou? A dica marca um número e diz se ele sai ou fica.',
  ];

  const soma = $derived(s.quebra && s.estado ? somas(s.quebra, s.estado.marcas) : null);

  function escolher(id: string) {
    const n = pers.tamanho(Number(id));
    void s.comecar(String(n), `${n} × ${n}`, async () => {
      const q = await gerarNoFundo<QuebraSumplete>('sumplete', () => [n, sementeNova()]);
      return { quebra: q, estado: { marcas: new Array(n * n).fill(0) } };
    });
  }

  function tocar(i: number) {
    if (!s.quebra || !s.estado || s.terminou) return;
    const marcas = [...s.estado.marcas];
    marcas[i] = ((marcas[i] + 1) % 3) as MarcaSumplete;
    s.mudar({ marcas });
  }

  /**
   * Segurar num número sem marca marca direto que ele fica (num marcado, limpa). Sem soltar, arrastar
   * faz o mesmo na linha ou coluna (o arrasto fica preso a ela, como no Nonograma).
   */
  function segurarCasa(i: number): MarcaSumplete | null {
    if (!s.quebra || !s.estado || s.terminou) return null;
    const alvo: MarcaSumplete = s.estado.marcas[i] === 0 ? 2 : 0;
    marcarCasa(i, alvo, true);
    return alvo;
  }
  function marcarCasa(i: number, alvo: MarcaSumplete, guardar = false) {
    if (!s.estado || s.terminou || s.estado.marcas[i] === alvo) return;
    // Arrastando para marcar, só pega os números ainda sem marca.
    if (!guardar && alvo === 2 && s.estado.marcas[i] !== 0) return;
    const marcas = [...s.estado.marcas];
    marcas[i] = alvo;
    s.mudar({ marcas }, guardar);
  }

  const dica = new DicaPedida(() => s.estado);
  function pedirDica() {
    const q = s.quebra, e = s.estado;
    if (!q || !e || !soma || s.terminou) return;
    const errado = e.marcas.findIndex((m, i) => (m === 1 && q.solucao[i] === 1) || (m === 2 && q.solucao[i] === 0));
    if (errado >= 0) { dica.mostrar(errado, e.marcas[errado] === 1 ? 'Este número está apagado, mas fica.' : 'Este número está marcado, mas sai.'); return; }
    // Entre os que ainda saem, o da linha ou coluna com menos números sem marca.
    const abertos = (i: number) => Math.min(...[0, 1].map((eixo) => e.marcas.filter((m, k) => !m && (eixo ? k % q.n === i % q.n : Math.floor(k / q.n) === Math.floor(i / q.n))).length));
    const saem = q.solucao.map((_, i) => i).filter((i) => !q.solucao[i] && !e.marcas[i]).sort((a, b) => abertos(a) - abertos(b));
    if (saem.length) dica.mostrar(saem[0], 'Este número sai.');
  }

  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Sumplete" comoJogar={COMO} opcoes={TAMANHOS} aoEscolher={escolher} tituloEscolha="Nível" tituloExtras="Personalizado" resumoExtras={pers.resumo((n) => `${n} × ${n}`)}>
  {#snippet depoisDaEscolha()}<CampoPersonalizado p={pers} />{/snippet}
  {#snippet rodape()}
    <button class="botao" type="button" disabled={!!s.terminou} onclick={pedirDica}><Icone nome="bulb" /><span>Dica</span></button>
  {/snippet}
  {#if s.quebra && s.estado && soma}
    {const q = $derived(s.quebra)}
    <Status texto={dica.texto} />
    <div class="ja-centro">
      <div class="ja-sumplete ja-gestos" style="--ja-colunas:{q.n + 1}" {@attach gestosGrade({ segurar: segurarCasa, arrastar: marcarCasa, largura: q.n, linha: true })}>
        {#each { length: q.n } as _, y (y)}
          {#each { length: q.n } as _, x (x)}
            {const i = $derived(y * q.n + x)}
            {const m = $derived(s.estado.marcas[i])}
            <button
              type="button"
              class="ja-sumplete-casa"
              data-marca={m || undefined}
              aria-label="Linha {y + 1}, coluna {x + 1}: {q.numeros[i]}{m === 1 ? ', apagado' : m === 2 ? ', fica' : ''}"
              onclick={() => tocar(i)}
              data-i={i}
              data-dica={dica.casa === i || undefined}
            >{q.numeros[i]}</button>
          {/each}
          <span class="ja-sumplete-alvo" data-ok={soma.linhas[y] === q.alvoLinhas[y] || undefined} data-faltou={soma.linhas[y] < q.alvoLinhas[y] || undefined} aria-label="Alvo da linha {y + 1}: {q.alvoLinhas[y]}, agora {soma.linhas[y]}">{q.alvoLinhas[y]}</span>
        {/each}
        {#each { length: q.n } as _, x (x)}
          <span class="ja-sumplete-alvo" data-ok={soma.colunas[x] === q.alvoColunas[x] || undefined} data-faltou={soma.colunas[x] < q.alvoColunas[x] || undefined} aria-label="Alvo da coluna {x + 1}: {q.alvoColunas[x]}, agora {soma.colunas[x]}">{q.alvoColunas[x]}</span>
        {/each}
        <span class="ja-sumplete-canto" aria-hidden="true"><Icone nome="sum" pequeno /></span>
      </div>
    </div>
  {/if}
</Casca>
