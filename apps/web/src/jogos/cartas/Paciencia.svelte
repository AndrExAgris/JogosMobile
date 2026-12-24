<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { sementeNova } from '@ja/contrato';
  import {
    comprar, destinoAutomatico, mover, novaPaciencia, dicaPaciencia, passoFinal, podeTerminarSozinho, semSaida, venceu,
    type DicaPaciencia, type EstadoPaciencia, type Local,
  } from '@ja/nucleo-cartas/paciencia';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { vibrar } from '../../lib/sensacao.ts';
  import { Icone } from '@ja/ui';
  import { avisar } from '../../lib/aviso.svelte.ts';
  import Base from './Base.svelte';
  import Carta from './Carta.svelte';
  import { emPassos, idCarta, mesaDeCartas } from './mesa.svelte.ts';
  import { alturaColuna, deslocamentos } from './pilha.ts';

  const s = new Sessao<{ virar: number }, EstadoPaciencia>('paciencia');
  const OPCOES = [
    { id: '1', titulo: 'Virando 1 carta', descricao: 'Mais fácil' },
    { id: '3', titulo: 'Virando 3 cartas', descricao: 'O clássico, mais difícil' },
  ];
  const COMO = [
    'Monte as quatro pilhas da direita, uma por naipe, do Ás ao Rei.',
    'Nas colunas, ponha cartas em ordem decrescente alternando vermelho e preto. Só o Rei vai para uma coluna vazia. Sequências abertas andam juntas.',
    'Arraste as cartas, ou toque numa carta para ela ir sozinha ao melhor lugar. Se não houver, ela fica selecionada: toque depois na coluna de destino. Toque no monte para virar cartas.',
  ];
  type Para = { tipo: 'fundacao' | 'coluna'; i: number };
  let sel = $state<Local | null>(null);
  let dica = $state.raw<DicaPaciencia>(null);
  const travada = $derived(!!s.estado && !s.terminou && semSaida(s.estado));

  function aplicar(n: EstadoPaciencia | null) {
    if (!n) return false;
    sel = null;
    dica = null;
    s.mudar(n);
    if (venceu(n)) void s.terminar('vitoria');
    return true;
  }
  const mesa = mesaDeCartas<Local, Para>({
    estado: () => s.estado,
    podeArrastar: () => !!s.estado && !s.terminou && !terminando,
    aceita: (de, para) => !!s.estado && !!mover(s.estado, de, para),
    soltar: (de, para) => aplicar(s.estado && mover(s.estado, de, para)),
  });
  let terminando = $state(false);
  let parar: (() => void) | undefined;
  /** Final automático, carta por carta. Um desfazer volta tudo de uma vez. */
  function terminarTudo() {
    if (terminando) return;
    terminando = true;
    let primeira = true;
    parar = emPassos(() => {
      const n = terminando && s.estado && !s.terminou ? passoFinal(s.estado) : null;
      if (!n) { terminando = false; return false; }
      s.mudar(n, primeira);
      primeira = false;
      if (venceu(n)) { terminando = false; void s.terminar('vitoria'); return false; }
      return true;
    });
  }
  function desfazer() { parar?.(); terminando = false; sel = null; dica = null; s.desfazer(); }
  function pedirDica() {
    if (!s.estado) return;
    sel = null;
    dica = dicaPaciencia(s.estado);
    if (!dica) avisar('Nenhuma jogada útil agora. Tente desfazer.');
  }
  const naDica = (de: Local) => !!dica && dica !== 'monte' && JSON.stringify(dica.de) === JSON.stringify(de);
  const paraDica = (tipo: Para['tipo'], i: number) => !!dica && dica !== 'monte' && dica.para.tipo === tipo && dica.para.i === i;
  function virar() {
    if (!s.estado || s.terminou || terminando) return;
    if (s.estado.estoque.length || s.estado.descarte.length) aplicar(comprar(s.estado));
  }
  function tocar(de: Local) {
    if (!s.estado || s.terminou || terminando) return;
    if (sel && !(sel.tipo === de.tipo && (sel as { i?: number }).i === (de as { i?: number }).i)) {
      const para = de.tipo === 'coluna' ? { tipo: 'coluna' as const, i: de.i } : de.tipo === 'fundacao' ? { tipo: 'fundacao' as const, i: de.i } : null;
      if (para && aplicar(mover(s.estado, sel, para))) return;
    }
    if (aplicar(destinoAutomatico(s.estado, de))) return;
    vibrar(40);
    sel = de;
  }
  function tocarVazia(tipo: 'coluna' | 'fundacao', i: number) {
    if (!s.estado || !sel || terminando) return;
    if (!aplicar(mover(s.estado, sel, { tipo, i }))) { vibrar(40); sel = null; }
  }
  const selecionada = (de: Local) => !!sel && sel.tipo === de.tipo && JSON.stringify(sel) === JSON.stringify(de);
  const selNaColuna = (i: number, k: number) => sel?.tipo === 'coluna' && sel.i === i && k >= sel.k;

  onMount(() => s.carregar());
  onDestroy(() => { parar?.(); s.destruir(); });
</script>

<Casca sessao={s} titulo="Paciência" comoJogar={COMO} opcoes={OPCOES} aoEscolher={(id) => s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => ({ quebra: { virar: Number(id) }, estado: novaPaciencia(sementeNova(), Number(id) as 1 | 3) }))} tituloEscolha="Como virar o monte?" aoDesfazer={desfazer}>
  {#snippet rodape()}
    {#if s.estado && !s.terminou}
      {#if podeTerminarSozinho(s.estado)}<button class="botao botao-primario" type="button" disabled={terminando} onclick={terminarTudo}><Icone nome="player-play" /><span>Terminar sozinho</span></button>
      {:else}<button class="botao" type="button" onclick={pedirDica}><Icone nome="bulb" /><span>Dica</span></button>{/if}
    {/if}
  {/snippet}
  {#if s.estado}
    {const e = $derived(s.estado)}
    {#if travada}
      <div class="aviso ja-aviso-jogo" data-tipo="aviso" role="alert">
        <Icone nome="alert-triangle" />
        <div><p class="aviso-titulo">Não dá mais para ganhar</p><p>Nenhuma jogada ajuda daqui em diante. Desfaça algumas jogadas ou desista.</p>
          <div class="ja-botoes ja-botoes-aviso">
            <button class="botao" type="button" disabled={!s.podeDesfazer} onclick={desfazer}><Icone nome="arrow-back-up" /><span>Desfazer</span></button>
            <button class="botao" type="button" onclick={() => s.terminar('derrota')}><Icone nome="flag" /><span>Desistir</span></button>
          </div>
        </div>
      </div>
    {/if}
    <div class="ja-mesa" style="--cols:7" {@attach mesa}>
      <div class="ja-mesa-linha">
        <Carta carta={e.estoque.length ? e.estoque[e.estoque.length - 1] : null} vazia="↻" rotulo={e.estoque.length ? `Monte, ${e.estoque.length} cartas` : 'Virar o descarte de volta'} dica={dica === 'monte'} aoTocar={virar} />
        <div class="ja-descarte" style="--n:{Math.min(e.virar, e.descarte.length)}">
          {#each e.descarte.slice(-e.virar) as c, k (`${c.n}-${c.v}`)}
            {const topo = $derived(k === Math.min(e.virar, e.descarte.length) - 1)}
            <div class="ja-no-descarte" data-carta={idCarta(c)} data-de={topo ? '{"tipo":"descarte"}' : undefined}><Carta carta={c} livre={topo} selecionada={topo && selecionada({ tipo: 'descarte' })} dica={topo && naDica({ tipo: 'descarte' })} aoTocar={() => topo && tocar({ tipo: 'descarte' })} /></div>
          {/each}
        </div>
        <span class="ja-espaco"></span>
        {#each e.fundacoes as f, i (i)}
          <Base cartas={f} {i} selecionada={selecionada({ tipo: 'fundacao', i })} dica={paraDica('fundacao', i)} aoTocar={() => (sel || !f.length ? tocarVazia('fundacao', i) : tocar({ tipo: 'fundacao', i }))} />
        {/each}
      </div>
      <div class="ja-mesa-colunas">
        {#each e.colunas as col, i (i)}
          {const d = $derived(deslocamentos(col))}
          <div class="ja-pilha-col" data-para={JSON.stringify({ tipo: 'coluna', i })} data-dica={paraDica('coluna', i) || undefined} style="height:calc(var(--carta-a) * {alturaColuna(col)})">
            {#if !col.length}<Carta vazia="K" rotulo="Coluna vazia" aoTocar={() => tocarVazia('coluna', i)} />{/if}
            {#each col as c, k (`${c.n}-${c.v}-${k}`)}
              <div class="ja-na-pilha" data-carta={idCarta(c)} data-de={c.aberta ? JSON.stringify({ tipo: 'coluna', i, k }) : undefined} style="top:calc(var(--carta-a) * {d[k]})">
                <Carta carta={c} selecionada={selNaColuna(i, k)} dica={!!dica && dica !== 'monte' && dica.de.tipo === 'coluna' && dica.de.i === i && k >= dica.de.k} aoTocar={() => (c.aberta ? tocar({ tipo: 'coluna', i, k }) : sel && tocarVazia('coluna', i))} />
              </div>
            {/each}
          </div>
        {/each}
      </div>
    </div>
  {/if}
</Casca>
