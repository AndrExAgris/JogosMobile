<script lang="ts">
  /** Perfil do multiplayer: apelido e imagem (foto ou só uma cor). Vale a partir da próxima sala. */
  import { Icone } from '@ja/ui';
  import type { Perfil } from '@ja/multi';
  import Tela from '../../lib/Tela.svelte';
  import { ir, rota, voltar } from '../../lib/rotas.svelte.ts';
  import { CORES, lerPerfil, reduzirFoto, salvarPerfil } from '../../lib/multi/perfil.svelte.ts';
  import { sala } from '../../lib/multi/sala.svelte.ts';
  import Avatar from '../../lib/multi/Avatar.svelte';

  let perfil = $state<Perfil>({ apelido: '', cor: Math.floor(Math.random() * CORES) });
  let erro = $state('');
  let arquivo: HTMLInputElement;
  void lerPerfil().then((p) => { if (p) perfil = p; });
  const depois = $derived(new URLSearchParams(rota.caminho.split('?')[1] ?? '').get('depois'));

  async function escolherFoto(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try { perfil.foto = await reduzirFoto(f); } catch { window.OpenDesign.toast({ tipo: 'erro', texto: 'Não deu para abrir essa imagem. Escolha outra.' }); }
  }

  async function salvar(ev: SubmitEvent) {
    ev.preventDefault();
    perfil.apelido = perfil.apelido.trim();
    if (!perfil.apelido) { erro = 'Escreva um apelido para os outros saberem quem é você.'; return; }
    await salvarPerfil(perfil);
    window.OpenDesign.toast({ tipo: 'sucesso', texto: sala.ativa ? 'Perfil salvo. Vale a partir da próxima sala.' : 'Perfil salvo.' });
    if (depois) ir(depois, true); else voltar('/multi');
  }
</script>

<Tela titulo="Perfil" voltarPara="/multi">
  <form class="ja-pilha" onsubmit={salvar}>
    <div class="ja-perfil-topo">
      <Avatar {perfil} tamanho={88} />
      <div class="grupo-acoes">
        <button class="botao" type="button" onclick={() => arquivo.click()}><Icone nome="photo" /><span>{perfil.foto ? 'Trocar foto' : 'Escolher foto'}</span></button>
        {#if perfil.foto}<button class="botao botao-terciario" type="button" onclick={() => (perfil.foto = undefined)}><span>Usar só a cor</span></button>{/if}
      </div>
      <input bind:this={arquivo} type="file" accept="image/*" hidden onchange={escolherFoto}>
    </div>
    <div class="campo" data-estado={erro ? 'erro' : undefined}>
      <label for="p-apelido">Apelido</label>
      <input class="entrada" id="p-apelido" maxlength="16" autocomplete="off" bind:value={perfil.apelido} oninput={() => (erro = '')} aria-invalid={!!erro}>
      {#if erro}<span class="mensagem mensagem-erro"><Icone nome="alert-triangle" />{erro}</span>{:else}<span class="ajuda">Aparece para os outros jogadores da sala.</span>{/if}
    </div>
    <fieldset class="ja-perfil-cores">
      <legend class="ui-medio">Cor</legend>
      {#each Array.from({ length: CORES }, (_, i) => i) as c (c)}
        <label class="ja-perfil-cor ja-cor-{c}" title="Cor {c + 1}">
          <input type="radio" name="cor" value={c} bind:group={perfil.cor} aria-label="Cor {c + 1}">
        </label>
      {/each}
    </fieldset>
    {#if sala.ativa}<p class="ui-pequeno texto-2 ja-sem-margem">Mudanças valem a partir da próxima sala.</p>{/if}
    <div class="grupo-acoes"><button class="botao botao-primario" type="submit"><span>Salvar perfil</span></button></div>
  </form>
</Tela>
