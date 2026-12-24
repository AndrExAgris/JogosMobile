<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { sementeNova } from '@ja/contrato';
  import { destinoFC, moverFC, novoFreecell, venceuFC, type EstadoFreecell, type LocalFC, passoFinalFC, podeTerminarFC, sequencia } from '@ja/nucleo-cartas/freecell';
  import { aplicarPassoFC, type PassoFC } from '@ja/nucleo-cartas/freecell-dica';
  import { avisar } from '../../lib/aviso.svelte.ts';
  import { gerarNoFundo } from '../../lib/jogo/gerar.ts';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { vibrar } from '../../lib/sensacao.ts';
  import { Icone } from '@ja/ui';
  import Base from './Base.svelte';
  import Carta from './Carta.svelte';
  import { emPassos, idCarta, mesaDeCartas } from './mesa.svelte.ts';
  import { alturaColuna, deslocamentos } from './pilha.ts';

  const s = new Sessao<{ modo: string }, EstadoFreecell>('freecell');
  const COMO = [
    'Todas as cartas estão abertas. Monte as quatro fundações (à direita), uma por naipe, do Ás ao Rei.',
    'Nas colunas, desça alternando vermelho e preto. As quatro células da esquerda guardam uma carta cada. Sequências andam juntas quando há espaço livre suficiente.',
    'Toque numa carta para movê-la ao melhor lugar, ou selecione e toque no destino.',
    'Travou? A dica procura um caminho até o fim e mostra a próxima jogada dele.',
  ];
  let sel = $state<LocalFC | null>(null);

  function aplicar(n: EstadoFreecell | null) {
    if (!n) return false;
    sel = null;
    s.mudar(n);
    if (venceuFC(n)) void s.terminar('vitoria');
    return true;
  }
  /** A carta e as de cima formam sequência (dá para levar juntas). */
  const podeSair = (e: EstadoFreecell, i: number, k: number) => sequencia(e.colunas[i], k);
  type Para = { tipo: 'celula' | 'coluna' | 'fundacao'; i: number };
  const mesa = mesaDeCartas<LocalFC, Para>({
    estado: () => s.estado,
    podeArrastar: () => !!s.estado && !s.terminou && !terminando,
    aceita: (de, para) => !!s.estado && !!moverFC(s.estado, de, para),
    soltar: (de, para) => aplicar(s.estado && moverFC(s.estado, de, para)),
  });
  /**
   * Dica: o resolvedor acha um caminho inteiro até o fim, guardado posição por posição. Quem segue as dicas (ou
   * desfaz) continua no mesmo caminho, sem dicas que se contradizem; fora dele, procura outro.
   */
  let plano = new Map<string, PassoFC>();
  let procurando = $state(false);
  let pedida = $state.raw<{ estado: EstadoFreecell; passo: PassoFC } | null>(null);
  const dica = $derived(pedida && pedida.estado === s.estado ? pedida.passo : null);
  const foto = (e: EstadoFreecell) => JSON.stringify([e.colunas, e.celulas, e.fundacoes].map((l) => l.map((x) => (Array.isArray(x) ? x.map((c) => c.n * 13 + c.v) : x && x.n * 13 + x.v))));
  async function pedirDica() {
    const agora = s.estado;
    if (!agora || s.terminou || terminando || procurando) return;
    sel = null;
    if (!plano.has(foto(agora))) {
      procurando = true;
      const inicio = $state.snapshot(agora) as EstadoFreecell;
      const passos = await gerarNoFundo<PassoFC[] | null>('dicaFreecell', () => [inicio]).catch(() => null);
      procurando = false;
      plano = new Map();
      let e = inicio;
      for (const p of passos ?? []) {
        const r = aplicarPassoFC(e, p);
        if (!r) break;
        plano.set(foto(e), { de: p.de, para: r.para });
        e = r.estado;
      }
    }
    if (s.estado !== agora) return;
    const passo = plano.get(foto(agora));
    if (passo) pedida = { estado: agora, passo };
    else avisar('Não achei saída daqui. Desfaça algumas jogadas e peça de novo.');
  }
  const daDica = (tipo: LocalFC['tipo'], i: number, k = 0) => !!dica && dica.de.tipo === tipo && dica.de.i === i && (dica.de.tipo !== 'coluna' || k >= dica.de.k);
  const paraDica = (tipo: Para['tipo'], i: number) => !!dica && dica.para.tipo === tipo && dica.para.i === i;
  let terminando = $state(false);
  let parar: (() => void) | undefined;
  /** Final automático, carta por carta. Um desfazer volta tudo de uma vez. */
  function terminarTudo() {
    if (terminando) return;
    terminando = true;
    let primeira = true;
    parar = emPassos(() => {
      const n = terminando && s.estado && !s.terminou ? passoFinalFC(s.estado) : null;
      if (!n) { terminando = false; return false; }
      s.mudar(n, primeira);
      primeira = false;
      if (venceuFC(n)) { terminando = false; void s.terminar('vitoria'); return false; }
      return true;
    });
  }
  function desfazer() { parar?.(); terminando = false; sel = null; s.desfazer(); }
  function tocar(de: LocalFC) {
    if (!s.estado || s.terminou || terminando) return;
    if (sel && JSON.stringify(sel) !== JSON.stringify(de)) {
      const para = de.tipo === 'coluna' ? { tipo: 'coluna' as const, i: de.i } : de;
      if (aplicar(moverFC(s.estado, sel, para))) return;
    }
    if (de.tipo !== 'fundacao' && aplicar(destinoFC(s.estado, de))) return;
    vibrar(40);
    sel = de;
  }
  function vazio(tipo: 'celula' | 'coluna' | 'fundacao', i: number) {
    if (!s.estado || !sel || terminando) return;
    if (!aplicar(moverFC(s.estado, sel, { tipo, i }))) { vibrar(40); sel = null; }
  }
  onMount(() => s.carregar());
  onDestroy(() => { parar?.(); s.destruir(); });
</script>

<Casca sessao={s} titulo="FreeCell" comoJogar={COMO} opcoes={[{ id: 'n', titulo: 'Nova mão', descricao: 'Quase toda mão tem solução' }]} aoEscolher={(id) => s.comecar(id, 'FreeCell', () => ({ quebra: { modo: id }, estado: novoFreecell(sementeNova()) }))} aoDesfazer={desfazer}>
  {#snippet rodape()}
    {#if s.estado && !s.terminou && podeTerminarFC(s.estado)}<button class="botao botao-primario" type="button" disabled={terminando} onclick={terminarTudo}><Icone nome="player-play" /><span>Terminar sozinho</span></button>
    {:else if s.estado && !s.terminou}<button class="botao" type="button" disabled={procurando} aria-busy={procurando} onclick={pedirDica}><Icone nome="bulb" /><span>{procurando ? 'Procurando' : 'Dica'}</span></button>{/if}
  {/snippet}
  {#if s.estado}
    {const e = $derived(s.estado)}
    <div class="ja-mesa" style="--cols:8" {@attach mesa}>
      <div class="ja-mesa-linha">
        {#each e.celulas as c, i (i)}
          {const lugar = $derived(JSON.stringify({ tipo: 'celula', i }))}
          <div class="ja-base" data-para={lugar}>
            <Carta vazia="" rotulo="Célula livre" dica={paraDica('celula', i)} aoTocar={() => vazio('celula', i)} />
            {#if c}{#key idCarta(c)}<div class="ja-na-pilha" style="top:0" data-carta={idCarta(c)} data-de={lugar}><Carta carta={c} selecionada={sel?.tipo === 'celula' && sel.i === i} dica={daDica('celula', i)} aoTocar={() => tocar({ tipo: 'celula', i })} /></div>{/key}{/if}
          </div>
        {/each}
        {#each e.fundacoes as f, i (i)}
          <Base cartas={f} {i} dica={paraDica('fundacao', i)} aoTocar={() => vazio('fundacao', i)} />
        {/each}
      </div>
      <div class="ja-mesa-colunas">
        {#each e.colunas as col, i (i)}
          {const d = $derived(deslocamentos(col, 4.5))}
          <div class="ja-pilha-col" data-para={JSON.stringify({ tipo: 'coluna', i })} data-dica={paraDica('coluna', i) || undefined} style="height:calc(var(--carta-a) * {alturaColuna(col, 4.5)})">
            {#if !col.length}<Carta vazia="" rotulo="Coluna vazia" dica={paraDica('coluna', i)} aoTocar={() => vazio('coluna', i)} />{/if}
            {#each col as c, k (`${c.n}-${c.v}`)}
              <div class="ja-na-pilha" data-carta={idCarta(c)} data-de={podeSair(e, i, k) ? JSON.stringify({ tipo: 'coluna', i, k }) : undefined} style="top:calc(var(--carta-a) * {d[k]})">
                <Carta carta={c} selecionada={sel?.tipo === 'coluna' && sel.i === i && k >= sel.k} dica={daDica('coluna', i, k)} aoTocar={() => tocar({ tipo: 'coluna', i, k })} />
              </div>
            {/each}
          </div>
        {/each}
      </div>
    </div>
  {/if}
</Casca>
