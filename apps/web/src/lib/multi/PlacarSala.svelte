<script lang="ts">
  /**
   * Placar da sala: vitórias de cada jogador, por jogo (o host conta; vale enquanto a sala
   * existir). Com `jogo`, só a tabela desse jogo (no fim da partida).
   */
  import { JOGOS_MULTI } from '@ja/multi/jogos';
  import type { Saguao } from '@ja/multi';
  import Avatar from './Avatar.svelte';

  let { saguao, jogo, membro }: { saguao: Saguao; jogo?: string; membro: number | null } = $props();

  const tabelas = $derived(
    Object.entries(saguao.placar)
      .filter(([id]) => !jogo || id === jogo)
      .map(([id, t]) => ({
        id,
        nome: JOGOS_MULTI[id]?.nome ?? id,
        linhas: saguao.jogadores
          .map((j) => ({ j, v: t[j.membro] ?? 0 }))
          .sort((a, b) => b.v - a.v),
      }))
      .filter((t) => t.linhas.some((l) => l.v > 0)),
  );
</script>

{#each tabelas as t (t.id)}
  <section class="grupo-config">
    <h2 class="grupo-config-titulo">{jogo ? 'Placar da sala' : `Placar: ${t.nome}`}</h2>
    <div class="lista-config">
      {#each t.linhas as { j, v } (j.membro)}
        <div class="linha-config">
          <Avatar perfil={j.perfil} tamanho={28} />
          <span class="linha-texto"><span class="linha-titulo">{j.perfil.apelido}{j.membro === membro ? ' (você)' : ''}</span></span>
          <span class="ja-placar-vitorias"><span class="ja-numero">{v}</span> {v === 1 ? 'vitória' : 'vitórias'}</span>
        </div>
      {/each}
    </div>
  </section>
{/each}
