<script lang="ts">
  /**
   * Leitor de QR do próprio app: câmera traseira no WebView e decodificação com o jsQR
   * (Apache 2.0), em quadros reduzidos, umas 8 vezes por segundo.
   */
  import { onDestroy, onMount } from 'svelte';
  import jsQR from 'jsqr';

  let { aoLer, ativo = true }: { aoLer: (texto: string) => void; ativo?: boolean } = $props();
  let video = $state<HTMLVideoElement>();
  let estado = $state<'abrindo' | 'lendo' | 'sem-permissao' | 'sem-camera'>('abrindo');
  let fluxo: MediaStream | null = null;
  let timer = 0;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

  async function abrir() {
    estado = 'abrindo';
    try {
      fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch (e) {
      estado = (e as DOMException)?.name === 'NotAllowedError' ? 'sem-permissao' : 'sem-camera';
      return;
    }
    video!.srcObject = fluxo;
    await video!.play().catch(() => {});
    estado = 'lendo';
    ler();
  }

  function ler() {
    timer = window.setTimeout(ler, 120);
    const v = video;
    if (!ativo || !v || v.readyState < 2 || !v.videoWidth) return;
    const escala = Math.min(1, 640 / v.videoWidth);
    const w = Math.round(v.videoWidth * escala), h = Math.round(v.videoHeight * escala);
    canvas.width = w; canvas.height = h;
    ctx.drawImage(v, 0, 0, w, h);
    const r = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
    if (r?.data) aoLer(r.data);
  }

  onMount(abrir);
  onDestroy(() => {
    clearTimeout(timer);
    fluxo?.getTracks().forEach((t) => t.stop());
  });
</script>

<div class="ja-leitor">
  <video bind:this={video} playsinline muted></video>
  {#if estado === 'lendo'}<span class="ja-leitor-mira" aria-hidden="true"></span>{/if}
  {#if estado === 'sem-permissao' || estado === 'sem-camera'}
    <div class="estado-recurso" data-estado={estado === 'sem-permissao' ? 'permissao' : 'indisponivel'}>
      <h3>{estado === 'sem-permissao' ? 'Precisa de permissão' : 'Câmera indisponível'}</h3>
      <p>{estado === 'sem-permissao' ? 'Para ler o QR da sala, o app precisa usar a câmera. Nada é gravado nem enviado.' : 'Não deu para abrir a câmera deste aparelho.'}</p>
      <div class="grupo-acoes"><button class="botao botao-primario" type="button" onclick={abrir}><span>Tentar de novo</span></button></div>
    </div>
  {/if}
</div>
