<script lang="ts">
  /** Multiplayer: Perfil, Criar sala e Entrar (ou voltar para a sala aberta). */
  import { Icone } from '@ja/ui';
  import type { Perfil } from '@ja/multi';
  import Tela from '../../lib/Tela.svelte';
  import { ir } from '../../lib/rotas.svelte.ts';
  import { nativo } from '../../lib/plataforma.ts';
  import { lerPerfil } from '../../lib/multi/perfil.svelte.ts';
  import { sala } from '../../lib/multi/sala.svelte.ts';
  import Avatar from '../../lib/multi/Avatar.svelte';

  let perfil = $state<Perfil | null>(null);
  let carregado = $state(false);
  void lerPerfil().then((p) => { perfil = p; carregado = true; });

  /** Sem perfil, Criar e Entrar passam antes pelo Perfil. */
  function seguir(destino: string) {
    ir(perfil?.apelido ? destino : `/multi/perfil?depois=${encodeURIComponent(destino)}`);
  }
</script>

<Tela titulo="Multiplayer">
  {#if !nativo && !import.meta.env.DEV}
    <div class="painel"><div class="estado-recurso" data-estado="indisponivel">
      <span class="estado-icone"><Icone nome="device-mobile-rotated" /></span>
      <h3>Só no app Android</h3>
      <p>No multiplayer, um celular abre a sala e os outros entram lendo um QR, todos na mesma rede Wi-Fi e sem internet. Por enquanto ele funciona só no app Android; o site fica para depois.</p>
    </div></div>
  {:else}
    {#if !sala.ativa && sala.saiuParado}
      <div class="aviso" role="status">
        <Icone nome="clock" />
        <div><p class="aviso-titulo">Você saiu da sala</p><p>O celular ficou 10 minutos sem uso (ou o app foi fechado). Para jogar de novo, entre de novo pela lista de salas ou pelo QR do host.</p></div>
      </div>
    {/if}
    {#if sala.ativa}
      <div class="aviso" role="status">
        <Icone nome="users" />
        <div>
          <p class="aviso-titulo">Você está numa sala</p>
          <p>{sala.souHost ? 'Você é o host.' : 'A sala continua aberta enquanto o app estiver aberto.'}</p>
        </div>
      </div>
      <div class="grupo-acoes"><button data-od-navega class="botao botao-primario" type="button" onclick={() => ir('/multi/sala')}><Icone nome="arrow-right" /><span>Voltar para a sala</span></button></div>
    {/if}
    <p class="ui texto-2 ja-sem-margem">Jogue com quem está perto: um celular abre a sala e os outros entram com um toque, se estiverem no mesmo Wi-Fi, ou lendo o QR. Não precisa de internet.</p>
    <div class="ja-multi-inicio">
      <button data-od-navega class="ja-multi-perfil" type="button" onclick={() => ir('/multi/perfil')} aria-label="Editar perfil">
        {#if perfil?.apelido}<Avatar {perfil} tamanho={96} />{:else}<span class="ja-multi-sem-foto"><Icone nome="user-edit" /></span>{/if}
        <strong>{carregado ? (perfil?.apelido || 'Criar perfil') : ''}</strong>
        <small>{perfil?.apelido ? 'Toque para editar' : 'Escolha um apelido e uma imagem'}</small>
      </button>
      <div class="ja-multi-botoes">
        <button data-od-navega class="botao botao-primario" type="button" disabled={sala.ativa} onclick={() => seguir('/multi/criar')}><Icone nome="qrcode" /><span>Criar sala</span></button>
        <button data-od-navega class="botao botao-secundario" type="button" disabled={sala.ativa} onclick={() => seguir('/multi/entrar')}><Icone nome="scan" /><span>Entrar na sala</span></button>
      </div>
    </div>
  {/if}
</Tela>
