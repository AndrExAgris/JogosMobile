<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { criarAleatorio, sementeNova } from '@ja/contrato';
  import { DIGITOS, TENTATIVAS, marcar, melhoresMarcas, resultado, sortearCodigo } from '@ja/nucleo-palavras/codigo-cor';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { digitar } from '../../lib/jogo/digitar.ts';
  import { avisar } from '../../lib/aviso.svelte.ts';
  import { sentir, tremer } from '../../lib/sensacao.ts';

  interface Estado { palpites: string[]; atual: string; cursor: number }
  const VAZIA = ' '.repeat(DIGITOS);
  const s = new Sessao<{ codigo: string }, Estado>('codigo-cor');
  const COMO = [
    'Aparece uma cor. Descubra o código hexadecimal dela em até seis palpites.',
    'O código tem seis dígitos, de 0 a 9 e de A a F (A vale 10 e F vale 15). Os dois primeiros dizem quanto há de vermelho, os dois do meio, de verde, e os dois últimos, de azul: 00 é nada e FF é o máximo. Assim, FF0000 é vermelho puro, FFFF00 é amarelo, 000000 é preto e FFFFFF é branco.',
    'Depois de cada palpite, verde é dígito certo no lugar certo; amarelo com um ponto é dígito que existe em outro lugar; apagado não existe no código.',
    'A cor do seu último palpite aparece ao lado da cor certa: compare as duas para saber se falta vermelho, verde ou azul, ou se está claro ou escuro demais.',
  ];
  const TECLAS = ['0123456', '789abc', 'def'];
  const MARCAS = { certa: ', certo', lugar: ', em outro lugar', nao: ', não tem' };

  const e = $derived(s.estado);
  const codigo = $derived(s.quebra?.codigo ?? '');
  const teclado = $derived(e ? melhoresMarcas(e.palpites, codigo) : {});
  const ultimo = $derived(e?.palpites.at(-1));

  let grade = $state<HTMLElement>();
  function recusar(texto: string) { sentir('erro'); tremer(grade); avisar(texto); }
  function tecla(t: string) {
    if (!e || s.terminou) return;
    if (t === 'enviar') {
      if (e.atual.includes(' ')) { recusar('O código tem seis dígitos.'); return; }
      if (e.palpites.includes(e.atual)) { recusar('Você já tentou esse código.'); return; }
      const palpites = [...e.palpites, e.atual];
      s.mudar({ palpites, atual: VAZIA, cursor: 0 }, false);
      const r = resultado(palpites, codigo);
      if (r) void s.terminar(r);
      return;
    }
    const n = digitar(e.atual, e.cursor, t);
    if (n) s.mudar({ ...e, ...n }, false);
  }
  function fisico(ev: KeyboardEvent) {
    if (!e || s.terminou || s.coberta || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const t = ev.key === 'Backspace' ? 'apagar' : ev.key === 'Enter' ? 'enviar' : /^[0-9a-f]$/i.test(ev.key) ? ev.key.toLowerCase() : '';
    if (!t) return;
    ev.preventDefault();
    tecla(t);
  }
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<svelte:window onkeydown={fisico} />

<Casca sessao={s} titulo="Código da Cor" comoJogar={COMO} opcoes={[{ id: 'normal', titulo: 'Seis palpites' }]}
  aoEscolher={(id) => s.comecar(id, 'Seis palpites', () => ({ quebra: { codigo: sortearCodigo(criarAleatorio(sementeNova())) }, estado: { palpites: [], atual: VAZIA, cursor: 0 } }))}
  semDesfazer tituloFim={s.terminou === 'vitoria' ? (s.recorde ? 'Novo recorde!' : 'Acertou!') : 'Não foi dessa vez'} textoFim={`O código era #${codigo.toUpperCase()}.`}>
  {#snippet faixa()}{#if e}<span class="ja-placar-item"><span class="ja-numero">{e.palpites.length}</span> / {TENTATIVAS}</span>{/if}{/snippet}
  {#if e}
    <div class="codigo-cor">
      <div class="amostras">
        <figure><span class="amostra" style="background:#{codigo}"></span><figcaption>Cor certa</figcaption></figure>
        <figure>
          <span class="amostra" data-vazia={!ultimo || undefined} style={ultimo ? `background:#${ultimo}` : ''}>{ultimo ? '' : '?'}</span>
          <figcaption>{ultimo ? `Seu palpite, #${ultimo.toUpperCase()}` : 'Seu palpite'}</figcaption>
        </figure>
      </div>
      <div class="codigo-grade" bind:this={grade}>
        <div class="canais" aria-hidden="true"><span>Vermelho</span><span>Verde</span><span>Azul</span></div>
        {#each { length: TENTATIVAS } as _, li (li)}
          {const palpite = $derived(e.palpites[li])}
          {const marcas = $derived(palpite ? marcar(palpite, codigo) : null)}
          {const linhaAtual = $derived(li === e.palpites.length && !s.terminou)}
          <div class="linha">
            {#each { length: DIGITOS } as __, ci (ci)}
              {const d = $derived((palpite ?? (linhaAtual ? e.atual : ''))[ci]?.trim() ?? '')}
              {#if linhaAtual}
                <button type="button" class="ja-termo-letra" data-atual data-cursor={e.cursor === ci || undefined} aria-label="Dígito {ci + 1}, {d || 'vazio'}" onclick={() => s.mudar({ ...e, cursor: ci }, false)}>{d}</button>
              {:else}
                <span class="ja-termo-letra" data-marca={marcas?.[ci]}>{d}{#if marcas}<span class="sr-only">{MARCAS[marcas[ci]]}</span>{/if}</span>
              {/if}
            {/each}
            <span class="previa" style={palpite ? `background:#${palpite}` : ''} aria-hidden="true"></span>
          </div>
        {/each}
      </div>
      {#if !s.terminou}
        <div class="teclado" role="group" aria-label="Teclado">
          {#each TECLAS as linha, li (li)}
            <div class="ja-teclado-linha">
              {#if li === 2}<button class="botao ja-tecla-letra larga" type="button" aria-label="Apagar" onclick={() => tecla('apagar')}><Icone nome="backspace" /></button>{/if}
              {#each linha as t (t)}<button class="botao ja-tecla-letra" type="button" data-marca={teclado[t]} onclick={() => tecla(t)}>{t}</button>{/each}
              {#if li === 2}<button class="botao botao-primario ja-tecla-letra larga" type="button" aria-label="Enviar" onclick={() => tecla('enviar')}><Icone nome="corner-down-left" /></button>{/if}
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</Casca>

<style>
  .codigo-cor { display: flex; flex-direction: column; align-items: center; gap: var(--e-3); padding-inline: var(--grade-margem-compacta); }
  .amostras { display: grid; grid-template-columns: 1fr 1fr; width: 100%; max-width: 420px; }
  figure { margin: 0; display: flex; flex-direction: column; gap: var(--e-1); }
  /* Sem vão entre as duas: a diferença de cor aparece na emenda. */
  .amostra { display: grid; place-items: center; height: clamp(56px, 11vh, 120px); border: 2px solid var(--borda-controle); border-radius: var(--raio-painel) 0 0 var(--raio-painel); border-right: 0; }
  figure + figure .amostra { border-radius: 0 var(--raio-painel) var(--raio-painel) 0; border-right: 2px solid var(--borda-controle); border-left: 0; }
  .amostra[data-vazia] { background: var(--superficie-sutil); color: var(--texto-2); font: 700 28px/1 var(--font-interface); }
  figcaption { font: 500 13px/18px var(--font-interface); color: var(--texto-2); text-align: center; }
  .codigo-grade { --l: min(44px, calc((100vw - 2 * var(--grade-margem-compacta)) / 7.6), calc((var(--altura-tela, 100dvh) - 464px) / 6)); display: flex; flex-direction: column; gap: 4px; }
  .linha, .canais { display: grid; grid-template-columns: repeat(6, var(--l)) calc(var(--l) * 0.6); gap: 4px; }
  .canais span { grid-column: span 2; text-align: center; white-space: nowrap; font: 600 11px/16px var(--font-interface); color: var(--texto-2); }
  .linha > :nth-child(3), .linha > :nth-child(5) { margin-inline-start: 2px; }
  .previa { align-self: stretch; margin-inline-start: 4px; border-radius: var(--raio-indicador); }
  .teclado { display: flex; flex-direction: column; gap: 6px; width: 100%; max-width: 420px; }
  .teclado :global(.ja-tecla-letra) { max-width: none; height: 50px; }
  .teclado :global(.larga) { flex: 1.6; }
  /* Deitado: a grade de um lado, a cor e o teclado do outro. */
  @media (orientation: landscape) and (max-height: 560px) {
    .codigo-cor { display: grid; grid-template-columns: auto minmax(0, 420px); justify-content: center; align-items: center; gap: var(--e-2) var(--e-6); }
    .codigo-grade { grid-row: 1 / 3; --l: clamp(28px, calc((100dvh - 150px) / 6), 40px); }
    .teclado { grid-column: 2; }
    .amostras { grid-column: 2; grid-row: 1; }
    .teclado :global(.ja-tecla-letra) { height: 48px; }
  }
</style>
