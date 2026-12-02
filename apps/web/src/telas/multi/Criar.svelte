<script lang="ts">
  /** Criar sala: na rede Wi-Fi atual, ou numa rede criada pelo próprio app (em breve). */
  import { Icone } from '@ja/ui';
  import Tela from '../../lib/Tela.svelte';
  import { ir } from '../../lib/rotas.svelte.ts';
  import { lerPerfil } from '../../lib/multi/perfil.svelte.ts';
  import { sala } from '../../lib/multi/sala.svelte.ts';

  let ocupado = $state(false);
  let erro = $state('');

  async function nestaRede() {
    const perfil = await lerPerfil();
    if (!perfil?.apelido) { ir('/multi/perfil?depois=/multi/criar', true); return; }
    ocupado = true;
    erro = '';
    const motivo = await sala.criarNestaRede(perfil);
    ocupado = false;
    if (motivo) erro = motivo; else ir('/multi/sala', true);
  }
</script>

<Tela titulo="Criar sala" voltarPara="/multi">
  <p class="ui texto-2 ja-sem-margem">Este celular vira o host: guarda a partida e mostra o QR para os outros entrarem.</p>
  <section class="grupo-config">
    <div class="lista-config">
      <button class="linha-config" type="button" onclick={nestaRede} aria-busy={ocupado} disabled={ocupado}>
        <Icone nome="wifi" />
        <span class="linha-texto"><span class="linha-titulo">Usar esta rede</span><span class="linha-descricao">Todos conectados no mesmo Wi-Fi (não precisa de internet)</span></span>
        <Icone nome="chevron-right" classe="linha-seta" />
      </button>
      <button class="linha-config" type="button" disabled>
        <Icone nome="access-point" />
        <span class="linha-texto"><span class="linha-titulo">Criar rede</span><span class="linha-descricao">Em breve: o app cria uma rede própria, para lugares sem Wi-Fi</span></span>
      </button>
    </div>
  </section>
  {#if erro}
    <div class="aviso" data-tipo="erro" role="alert"><Icone nome="alert-triangle" /><div><p class="aviso-titulo">Não deu para criar a sala</p><p>{erro}</p></div></div>
  {/if}
</Tela>
