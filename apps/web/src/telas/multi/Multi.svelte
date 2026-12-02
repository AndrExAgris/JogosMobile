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
    {#if !sala.ativa && sala.salva}
      <div class="aviso" role="status">
        <Icone nome="users" />
        <div><p class="aviso-titulo">A sala continua?</p><p>O app foi fechado com uma sala aberta{sala.salva.snapshot.partida ? ' e uma partida em andamento' : ''}. Dá para tentar voltar para ela.</p></div>
      </div>
      <div class="grupo-acoes">
        <button class="botao botao-terciario" type="button" onclick={() => void sala.sair()}><span>Esquecer a sala</span></button>
        <button class="botao botao-primario" type="button" onclick={async () => { await sala.voltarParaSalva(); ir('/multi/sala'); }}><Icone nome="arrow-right" /><span>Voltar para a sala</span></button>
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
      <div class="grupo-acoes"><button class="botao botao-primario" type="button" onclick={() => ir('/multi/sala')}><Icone nome="arrow-right" /><span>Voltar para a sala</span></button></div>
    {/if}
    <p class="ui texto-2 ja-sem-margem">Jogue com quem está perto: um celular abre a sala e os outros entram lendo o QR. Não precisa de internet.</p>
    <section class="grupo-config">
      <div class="lista-config">
        <button class="linha-config" type="button" onclick={() => ir('/multi/perfil')}>
          {#if perfil?.apelido}<Avatar {perfil} tamanho={32} />{:else}<Icone nome="user-edit" />{/if}
          <span class="linha-texto">
            <span class="linha-titulo">Perfil</span>
            <span class="linha-descricao">{carregado ? (perfil?.apelido ? perfil.apelido : 'Escolha um apelido e uma imagem') : ''}</span>
          </span>
          <Icone nome="chevron-right" classe="linha-seta" />
        </button>
        <button class="linha-config" type="button" disabled={sala.ativa} onclick={() => seguir('/multi/criar')}>
          <Icone nome="qrcode" />
          <span class="linha-texto"><span class="linha-titulo">Criar sala</span><span class="linha-descricao">Este celular vira o host e mostra o QR</span></span>
          <Icone nome="chevron-right" classe="linha-seta" />
        </button>
        <button class="linha-config" type="button" disabled={sala.ativa} onclick={() => seguir('/multi/entrar')}>
          <Icone nome="scan" />
          <span class="linha-texto"><span class="linha-titulo">Entrar</span><span class="linha-descricao">Leia o QR da sala com a câmera</span></span>
          <Icone nome="chevron-right" classe="linha-seta" />
        </button>
      </div>
    </section>
  {/if}
</Tela>
