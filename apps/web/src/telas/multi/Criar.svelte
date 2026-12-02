<script lang="ts">
  /** Criar sala: na rede Wi-Fi atual, ou numa rede criada pelo próprio app (em breve). */
  import { Icone } from '@ja/ui';
  import Tela from '../../lib/Tela.svelte';
  import { ir } from '../../lib/rotas.svelte.ts';
  import { lerPerfil } from '../../lib/multi/perfil.svelte.ts';
  import { sala } from '../../lib/multi/sala.svelte.ts';

  let ocupado = $state(false);
  let erro = $state('');

  let ocupadoRede = $state(false);

  async function criar(comRede: boolean) {
    const perfil = await lerPerfil();
    if (!perfil?.apelido) { ir('/multi/perfil?depois=/multi/criar', true); return; }
    if (comRede) ocupadoRede = true; else ocupado = true;
    erro = '';
    const motivo = comRede ? await sala.criarRede(perfil) : await sala.criarNestaRede(perfil);
    ocupado = ocupadoRede = false;
    if (motivo) erro = motivo; else ir('/multi/sala', true);
  }
</script>

<Tela titulo="Criar sala" voltarPara="/multi">
  <p class="ui texto-2 ja-sem-margem">Este celular vira o host: guarda a partida e mostra o QR para os outros entrarem.</p>
  <section class="grupo-config">
    <div class="lista-config">
      <button class="linha-config" type="button" onclick={() => criar(false)} aria-busy={ocupado} disabled={ocupado || ocupadoRede}>
        <Icone nome="wifi" />
        <span class="linha-texto"><span class="linha-titulo">Usar esta rede</span><span class="linha-descricao">Todos conectados no mesmo Wi-Fi (não precisa de internet)</span></span>
        <Icone nome="chevron-right" classe="linha-seta" />
      </button>
      <button class="linha-config" type="button" onclick={() => criar(true)} aria-busy={ocupadoRede} disabled={ocupado || ocupadoRede}>
        <Icone nome="access-point" />
        <span class="linha-texto"><span class="linha-titulo">Criar rede</span><span class="linha-descricao">O app cria uma rede só para a sala: faculdade, lugar sem Wi-Fi, carro</span></span>
        <Icone nome="chevron-right" classe="linha-seta" />
      </button>
    </div>
  </section>
  <p class="ui-pequeno texto-2 ja-sem-margem">Em "Criar rede", o Android pede a permissão de dispositivos Wi-Fi próximos (ou a localização, até o Android 12). Os outros continuam com os dados móveis para o resto do celular; a rede da sala vale só para o app e some quando ele fecha.</p>
  {#if erro}
    <div class="aviso" data-tipo="erro" role="alert"><Icone nome="alert-triangle" /><div><p class="aviso-titulo">Não deu para criar a sala</p><p>{erro}</p></div></div>
  {/if}
</Tela>
