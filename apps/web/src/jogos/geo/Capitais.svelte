<script lang="ts">
  /** Capitais e Bandeiras: dois modos, cada um com a partida e os recordes dele (ver lib/jogos-unidos.ts). */
  import type { Pergunta } from '@ja/geo/quiz';
  import QuizPaises from './QuizPaises.svelte';
  import { chaves } from '../../lib/armazenamento.ts';
  import { rota } from '../../lib/rotas.svelte.ts';

  const CHAVE = 'ja-capitais-modo';
  const FONTE: Record<Pergunta, string> = { capital: 'capitais', bandeira: 'descobre-bandeiras' };
  let pergunta = $state<Pergunta | null>(null);

  function inicial(guardadas: string[]): Pergunta {
    // Link antigo do Descobre Bandeiras abre no modo dele.
    if (rota.caminho.startsWith('/jogo/descobre-bandeiras')) return 'bandeira';
    let m: Pergunta = 'capital';
    try { if (localStorage.getItem(CHAVE) === 'bandeira') m = 'bandeira'; } catch { /* sem armazenamento local */ }
    // Partida guardada só no outro modo: abre nele, para ela aparecer.
    const outro = m === 'capital' ? 'bandeira' : 'capital';
    return !guardadas.includes(FONTE[m]) && guardadas.includes(FONTE[outro]) ? outro : m;
  }
  chaves('partidas').catch(() => []).then((c) => (pergunta = inicial(c)));

  function trocar(m: Pergunta) {
    pergunta = m;
    try { localStorage.setItem(CHAVE, m); } catch { /* sem armazenamento local */ }
  }
</script>

{#snippet seletor()}
  <div class="segmentado ja-segmentado-largo" role="group" aria-label="Modo">
    <button type="button" aria-pressed={pergunta === 'capital'} onclick={() => trocar('capital')}>Capitais</button>
    <button type="button" aria-pressed={pergunta === 'bandeira'} onclick={() => trocar('bandeira')}>Bandeiras</button>
  </div>
{/snippet}

{#if pergunta}{#key pergunta}<QuizPaises {pergunta} {seletor} />{/key}{/if}
