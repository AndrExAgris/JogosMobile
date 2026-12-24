<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { sementeNova } from '@ja/contrato';
  import { apagadas, gerarLuzes, resolverLuzes, tocarLuz } from '@ja/nucleo-grade/luzes';
  import { Icone } from '@ja/ui';
  import Status from '../../lib/jogo/Status.svelte';
  import Casca from '../../lib/jogo/Casca.svelte';
  import CampoPersonalizado from '../../lib/jogo/CampoPersonalizado.svelte';
  import { Personalizado } from '../../lib/jogo/personalizado.svelte.ts';
  import { DicaPedida } from '../../lib/jogo/dicaCasas.svelte.ts';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { vibrar } from '../../lib/sensacao.ts';

  interface Estado { acesas: boolean[]; toques: number }
  const s = new Sessao<{ n: number; minimo: number }, Estado>('luzes', { pontuacao: (e) => -e.toques });
  const OPCOES = [{ id: '4', titulo: 'Fácil', descricao: '4 × 4' }, { id: '5', titulo: 'Médio', descricao: '5 × 5' }, { id: '7', titulo: 'Difícil', descricao: '7 × 7' }];
  const pers = new Personalizado('luzes', 3, 7, 5);
  const COMO = [
    'Apague todas as luzes. Tocar numa casa inverte ela e as quatro vizinhas (em cima, embaixo e dos lados): acesa vira apagada e vice-versa.',
    'Tocar duas vezes na mesma casa desfaz o toque, então a ordem não importa: só importa quais casas você toca.',
    'Travou? A dica marca uma casa para tocar e diz quantos toques faltam.',
  ];
  function escolher(op: string) {
    const n = pers.tamanho(Number(op));
    const id = String(n);
    void s.comecar(id, `${n} × ${n}`, () => {
      const q = gerarLuzes(n, sementeNova());
      return { quebra: { n, minimo: q.toques }, estado: { acesas: q.acesas, toques: 0 } };
    });
  }
  function tocar(i: number) {
    if (!s.estado || !s.quebra || s.terminou) return;
    vibrar(8);
    const acesas = tocarLuz(s.estado.acesas, s.quebra.n, i);
    s.mudar({ acesas, toques: s.estado.toques + 1 });
    if (apagadas(acesas)) void s.terminar('vitoria');
  }
  const dica = new DicaPedida(() => s.estado);
  function pedirDica() {
    if (!s.estado || !s.quebra || s.terminou) return;
    const r = resolverLuzes(s.estado.acesas, s.quebra.n);
    if (r?.length) dica.mostrar(r[0], r.length === 1 ? 'Toque nesta casa para terminar.' : `Toque nesta casa. Faltam ${r.length} toques.`);
  }
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Apague as Luzes" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} textoFim={s.estado ? `${s.estado.toques} toques.` : undefined} tituloEscolha="Nível" tituloExtras="Personalizado" resumoExtras={pers.resumo((n) => `${n} × ${n}`)}>
  {#snippet depoisDaEscolha()}<CampoPersonalizado p={pers} />{/snippet}
  {#snippet faixa()}{#if s.estado}<span class="ja-placar-item"><span class="ja-numero">{s.estado.acesas.filter(Boolean).length}</span> acesas</span>{/if}{/snippet}
  {#snippet rodape()}
    <button class="botao" type="button" disabled={!!s.terminou} onclick={pedirDica}><Icone nome="bulb" /><span>Dica</span></button>
  {/snippet}
  {#if s.estado && s.quebra}
    <Status texto={dica.texto} />
    <div class="ja-centro">
      <div class="ja-luzes" style="--n:{s.quebra.n}">
        {#each s.estado.acesas as acesa, i (i)}
          <button type="button" class="ja-luz" data-acesa={acesa || undefined} data-dica={dica.casa === i || undefined} aria-label="Casa {i + 1}, {acesa ? 'acesa' : 'apagada'}" onclick={() => tocar(i)}></button>
        {/each}
      </div>
    </div>
  {/if}
</Casca>
