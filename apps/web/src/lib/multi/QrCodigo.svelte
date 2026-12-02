<script lang="ts">
  /** QR do convite da sala. Sempre preto no branco, que é o que as câmeras leem melhor. */
  import { renderSVG } from 'uqr';
  let { texto }: { texto: string } = $props();
  const svg = $derived(renderSVG(texto, { ecc: 'M', border: 2, blackColor: '#000', whiteColor: '#fff' }));
</script>

<div class="ja-qr" role="img" aria-label="QR para entrar na sala">{@html svg}</div>
