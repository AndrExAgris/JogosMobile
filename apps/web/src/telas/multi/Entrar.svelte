<script lang="ts">
  /** Entrar: lê o QR da sala com a câmera e conecta. */
  import { Icone } from '@ja/ui';
  import { lerConvite } from '@ja/multi';
  import Tela from '../../lib/Tela.svelte';
  import { ir } from '../../lib/rotas.svelte.ts';
  import { lerPerfil } from '../../lib/multi/perfil.svelte.ts';
  import { sala } from '../../lib/multi/sala.svelte.ts';
  import Leitor from '../../lib/multi/Leitor.svelte';

  let fase = $state<'lendo' | 'conectando' | 'erro'>('lendo');
  let erro = $state('');
  let ultimoInvalido = '';
  // Só no modo de desenvolvimento (navegador do computador): colar o convite em vez de ler o QR.
  const dev = import.meta.env.DEV;
  let colado = $state('');

  /** Já tratando um QR: o leitor continua lendo a cada 120 ms e chamaria de novo durante o await. */
  let tratando = false;
  async function lido(texto: string) {
    if (fase !== 'lendo' || tratando) return;
    const convite = lerConvite(texto);
    if (!convite) {
      if (texto !== ultimoInvalido) window.OpenDesign.toast({ texto: 'Esse QR não é de uma sala do Minijogos.' });
      ultimoInvalido = texto;
      return;
    }
    tratando = true;
    try {
      const perfil = await lerPerfil();
      if (!perfil?.apelido) { ir('/multi/perfil?depois=/multi/entrar', true); return; }
      fase = 'conectando';
      const motivo = await sala.entrar(perfil, convite);
      if (motivo) { erro = motivo; fase = 'erro'; } else ir('/multi/sala', true);
    } finally {
      tratando = false;
    }
  }
</script>

<Tela titulo="Entrar" voltarPara="/multi">
  {#if fase === 'erro'}
    <div class="aviso" data-tipo="erro" role="alert"><Icone nome="plug-connected-x" /><div><p class="aviso-titulo">Não deu para entrar</p><p>{erro}</p></div></div>
    <div class="grupo-acoes"><button class="botao botao-primario" type="button" onclick={() => { fase = 'lendo'; ultimoInvalido = ''; }}><Icone nome="scan" /><span>Ler de novo</span></button></div>
  {:else}
    <p class="ui texto-2 ja-sem-margem">{fase === 'conectando' ? 'Conectando à sala…' : 'Aponte a câmera para o QR que aparece no celular do host.'}</p>
    {#if dev}
      <form class="ja-linha-campo" onsubmit={(e) => { e.preventDefault(); void lido(colado.trim()); }}>
        <input class="entrada mono" aria-label="Convite (desenvolvimento)" placeholder="Convite MINIJOGOS:…" bind:value={colado}>
        <button class="botao" type="submit"><span>Entrar com o convite</span></button>
      </form>
    {/if}
    <Leitor aoLer={lido} ativo={fase === 'lendo'} />
  {/if}
</Tela>
