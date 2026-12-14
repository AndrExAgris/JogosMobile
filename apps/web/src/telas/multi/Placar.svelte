<script lang="ts">
  /** Placar da sala: vitórias de cada um (no total e por jogo) e as partidas da sessão. */
  import { Icone } from '@ja/ui';
  import { JOGOS_MULTI } from '@ja/multi/jogos';
  import Tela from '../../lib/Tela.svelte';
  import { ir } from '../../lib/rotas.svelte.ts';
  import { sala } from '../../lib/multi/sala.svelte.ts';
  import { acharJogo } from '../../lib/multi/tabuleiros.ts';
  import ResumoSala from '../../lib/multi/ResumoSala.svelte';

  const v = $derived(sala.vista);
  const saguao = $derived(v?.saguao ?? null);
  const historico = $derived([...(saguao?.historico ?? [])].reverse());
  const nome = (m: number) => (m === v?.membro ? 'Você' : saguao?.jogadores.find((j) => j.membro === m)?.perfil.apelido ?? 'Alguém que saiu');
  const texto = (r: NonNullable<typeof saguao>['historico'] extends (infer R)[] | undefined ? R : never) =>
    r.semResultado ? 'Sem resultado' : r.semVencedor ? 'Sem vencedor' : r.empate || !r.vencedores.length ? 'Empate' : `${r.vencedores.map(nome).join(' e ')} ${r.vencedores.length === 1 && r.vencedores[0] === v?.membro ? 'venceu' : r.vencedores.length > 1 ? 'venceram' : 'venceu'}`;
  $effect(() => { if (!sala.vista) ir('/multi', true); });
</script>

<Tela titulo="Placar da sala" voltarPara="/multi/sala">
  {#if saguao}
    {#if !historico.length}
      <p class="ui texto-2 ja-sem-margem">Nenhuma partida terminou ainda nesta sala.</p>
    {:else}
      <section class="grupo-config">
        <h2 class="grupo-config-titulo">Vitórias no total</h2>
        <ResumoSala {saguao} membro={v?.membro ?? null} />
      </section>
      <section class="grupo-config">
        <h2 class="grupo-config-titulo">Partidas ({historico.length})</h2>
        <div class="lista-config">
          {#each historico as r, i (historico.length - i)}
            <div class="linha-config">
              <Icone nome={acharJogo(r.jogo)?.icone ?? 'device-gamepad-2'} />
              <span class="linha-texto">
                <span class="linha-titulo">{JOGOS_MULTI[r.jogo]?.nome ?? r.jogo}: {texto(r)}</span>
                <span class="linha-descricao">{r.jogadores.map(nome).join(', ')}{r.motivo ? ` · ${r.motivo}` : ''}</span>
              </span>
            </div>
          {/each}
        </div>
      </section>
    {/if}
  {/if}
</Tela>
