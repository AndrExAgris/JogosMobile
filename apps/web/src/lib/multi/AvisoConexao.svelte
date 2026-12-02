<script lang="ts">
  /**
   * Avisos de conexão da sala, iguais no saguão e na partida: reconectando, host que saiu
   * (com "Criar nova sala?" para o sucessor) e, no host, quem caiu e não voltou.
   */
  import { Icone } from '@ja/ui';
  import { ir } from '../rotas.svelte.ts';
  import { sala } from './sala.svelte.ts';
  import QrCodigo from './QrCodigo.svelte';

  const v = $derived(sala.vista);
  const r = $derived(v?.reconexao ?? null);
  const naPartida = $derived(new Set(v?.partida?.assentos ?? []));
  const semVolta = $derived(v?.souHost ? (v.saguao?.jogadores.filter((j) => j.esperaVencida && naPartida.has(j.membro)) ?? []) : []);
  let ocupado = $state(false);
  let verQr = $state(false);
  /** No host, com a partida parada por alguém fora: o QR fica à mão para quem precisa entrar de novo. */
  const qrParaVoltar = $derived(!!v?.souHost && !!v.partida?.pausada && !!sala.qr);
  let erro = $state('');

  async function criar() {
    ocupado = true;
    erro = (await sala.criarComoSucessor()) ?? '';
    ocupado = false;
  }
  async function sair() {
    await sala.sair();
    ir('/multi', true);
  }
</script>

{#if r?.fase === 'tentando'}
  <div class="aviso" role="status"><span class="ponto-ao-vivo" aria-hidden="true"></span><div><p class="aviso-titulo">Reconectando à sala…</p><p>A conexão caiu. O app tenta voltar sozinho.</p></div></div>
{:else if r?.fase === 'sucessor'}
  <div class="aviso" data-tipo="aviso" role="alert">
    <Icone nome="plug-connected-x" />
    <div>
      <p class="aviso-titulo">{r.eraHost ? 'Reabrir a sala?' : 'O host saiu. Criar nova sala?'}</p>
      <p>{r.eraHost ? 'Este celular volta a ser o host, com a partida de onde parou.' : 'Este celular vira o host, com a partida de onde parou.'} Na mesma rede, os outros entram sozinhos.</p>
      {#if erro}<p>{erro}</p>{/if}
    </div>
  </div>
  <div class="grupo-acoes">
    <button class="botao botao-terciario" type="button" onclick={sair}><span>Sair da sala</span></button>
    <button class="botao botao-primario" type="button" onclick={criar} aria-busy={ocupado} disabled={ocupado}><Icone nome="qrcode" /><span>Criar nova sala</span></button>
  </div>
{:else if r?.fase === 'esperando'}
  <div class="aviso" data-tipo="aviso" role="status">
    <span class="ponto-ao-vivo" aria-hidden="true"></span>
    <div><p class="aviso-titulo">O host saiu</p><p>{r.lerQr ? `Quando ${r.nome} criar a nova sala, leia o QR que aparecer no celular dele.` : `Esperando ${r.nome} criar a nova sala…`}</p></div>
  </div>
  <div class="grupo-acoes">
    <button class="botao botao-terciario" type="button" onclick={sair}><span>Sair da sala</span></button>
    {#if r.lerQr}<button class="botao botao-primario" type="button" onclick={() => ir('/multi/entrar')}><Icone nome="scan" /><span>Ler o QR novo</span></button>{/if}
  </div>
{/if}

{#if qrParaVoltar}
  {#if verQr}<div class="ja-sala-qr"><QrCodigo texto={sala.qr!} /></div>{/if}
  <div class="grupo-acoes"><button class="botao botao-terciario" type="button" onclick={() => (verQr = !verQr)}><Icone nome="qrcode" /><span>{verQr ? 'Esconder QR' : 'Mostrar QR para voltar'}</span></button></div>
{/if}

{#each semVolta as j (j.membro)}
  <div class="aviso" data-tipo="aviso" role="alert">
    <Icone nome="plug-connected-x" />
    <div><p class="aviso-titulo">{j.perfil.apelido} não voltou</p><p>Dá para esperar mais um pouco ou tirar da sala. Tirar encerra a partida, e quem ficou ganha por abandono.</p></div>
  </div>
  <div class="grupo-acoes">
    <button class="botao" type="button" onclick={() => sala.cliente?.remover(j.membro)}><Icone nome="x" /><span>Remover {j.perfil.apelido}</span></button>
    <button class="botao botao-primario" type="button" onclick={() => sala.cliente?.esperar(j.membro)}><Icone nome="clock" /><span>Continuar esperando</span></button>
  </div>
{/each}
