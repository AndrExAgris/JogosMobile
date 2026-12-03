<script lang="ts">
  /** Vitórias de cada um na sala: foto, nome e cor, total e em que jogos ganhou. */
  import { JOGOS_MULTI } from '@ja/multi/jogos';
  import type { Saguao } from '@ja/multi';
  import Avatar from './Avatar.svelte';

  let { saguao, membro, destacar = [] }: { saguao: Saguao; membro: number | null; destacar?: number[] } = $props();
  const linhas = $derived(
    saguao.jogadores
      .map((j) => {
        const porJogo = Object.entries(saguao.placar)
          .map(([id, t]) => ({ nome: JOGOS_MULTI[id]?.nome ?? id, v: t[j.membro] ?? 0 }))
          .filter((x) => x.v > 0)
          .sort((a, b) => b.v - a.v);
        return { j, porJogo, total: porJogo.reduce((s, x) => s + x.v, 0) };
      })
      .sort((a, b) => b.total - a.total),
  );
</script>

<div class="lista-config ja-resumo-sala">
  {#each linhas as { j, porJogo, total } (j.membro)}
    <div class="linha-config" data-destaque={destacar.includes(j.membro) || undefined}>
      <Avatar perfil={j.perfil} tamanho={32} />
      <span class="linha-texto">
        <span class="linha-titulo">{j.perfil.apelido}{j.membro === membro ? ' (você)' : ''}</span>
        <span class="linha-descricao">{porJogo.length ? porJogo.map((x) => `${x.nome} ${x.v}`).join(' · ') : 'Nenhuma vitória ainda'}</span>
      </span>
      <span class="ja-placar-vitorias"><span class="ja-numero">{total}</span> {total === 1 ? 'vitória' : 'vitórias'}</span>
    </div>
  {/each}
</div>
