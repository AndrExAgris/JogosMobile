<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { pistas, resolverLinha, type QuebraNonograma } from '@ja/nucleo-grade/nonograma';
  import Status from '../../lib/jogo/Status.svelte';
  import Casca from '../../lib/jogo/Casca.svelte';
  import CampoPersonalizado from '../../lib/jogo/CampoPersonalizado.svelte';
  import { Personalizado } from '../../lib/jogo/personalizado.svelte.ts';
  import { DicaPedida } from '../../lib/jogo/dicaCasas.svelte.ts';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { gerarNoFundo } from '../../lib/jogo/gerar.ts';
  import { trajeto } from '../../lib/jogo/trajeto.ts';
  import { lerPreferencias, salvarPreferencias } from '../../lib/jogo/partida.ts';
  import { sentir, vibrar } from '../../lib/sensacao.ts';
  import { TEMPO_SEGURAR } from '../../lib/jogo/segurar.ts';

  /** 0 = vazia, 1 = pintada, 2 = marcada com X. */
  interface Estado { casas: number[] }
  const s = new Sessao<QuebraNonograma, Estado>('nonograma');
  const OPCOES = [{ id: '5', titulo: 'Fácil', descricao: '5 × 5' }, { id: '10', titulo: 'Médio', descricao: '10 × 10' }, { id: '15', titulo: 'Difícil', descricao: '15 × 15' }];
  const pers = new Personalizado('nonograma', 5, 15, 10);
  const COMO = [
    'Pinte as casas certas. Os números de cada linha e coluna são os tamanhos dos blocos pintados, na ordem, com pelo menos uma casa vazia entre eles.',
    'Exemplo: "3 1" numa linha quer dizer um bloco de três casas, uma ou mais vazias, e um bloco de uma.',
    'Toque para pintar. Com o modo X ligado, o toque marca as casas que com certeza ficam vazias. Arraste o dedo para pintar várias de uma vez. Segure numa casa vazia para marcar X sem trocar de modo (arrastando depois, segue marcando X).',
    'Quando uma linha ou coluna bate com os números, o resto dela ganha X sozinho (dá para desligar em Opções, antes de começar).',
    'Todo nonograma daqui se resolve só com lógica, sem chute.',
    'Travou? A dica marca uma casa e diz de qual linha ou coluna dá para deduzir.',
  ];
  let modoX = $state(false);
  const q = $derived(s.quebra);

  function escolher(op: string) {
    const n = pers.tamanho(Number(op));
    const id = String(n);
    void salvarPreferencias('nonograma', { xAuto });
    void s.comecar(id, `${n} × ${n}`, async () => {
      const quebra = await gerarNoFundo<QuebraNonograma>('nonograma', () => [n, n, sementeNova()]);
      return { quebra, estado: { casas: new Array(n * n).fill(0) } };
    });
  }

  const linhaOk = (y: number) => !!q && !!s.estado && pistas(s.estado.casas.slice(y * q.largura, (y + 1) * q.largura).map((v) => v === 1)).join() === q.linhas[y].join();
  const colunaOk = (x: number) => !!q && !!s.estado && pistas(Array.from({ length: q.altura }, (_, y) => s.estado!.casas[y * q.largura + x] === 1)).join() === q.colunas[x].join();

  // --- Pintar com toque e arraste ---
  let arrasto: { valor: number; inicio: number; eixo: 'x' | 'y' | null; antes: number[] } | null = null;
  let temporizador: ReturnType<typeof setTimeout> | null = null;
  const pararTempo = () => { if (temporizador) clearTimeout(temporizador); temporizador = null; };
  function aplicar(i: number) {
    if (!arrasto || !q || !s.estado) return;
    const casas = [...s.estado.casas];
    if (casas[i] === arrasto.valor) return;
    // Só mexe nas casas que estavam como a primeira do traço.
    if (arrasto.antes[i] !== arrasto.antes[arrasto.inicio]) return;
    casas[i] = arrasto.valor;
    s.mudar({ casas }, false);
  }
  function pressionar(e: PointerEvent, i: number) {
    if (!s.estado || !q || s.terminou) return;
    e.preventDefault();
    dedo = [e.clientX, e.clientY];
    const atual = s.estado.casas[i];
    const alvo = modoX ? 2 : 1;
    s.mudar({ ...s.estado }, true); // guarda para desfazer o traço inteiro
    arrasto = { valor: atual === alvo ? 0 : alvo, inicio: i, eixo: null, antes: [...s.estado.casas] };
    aplicar(i);
    // Segurar numa casa vazia (sem arrastar) marca X e o traço segue marcando X.
    pararTempo();
    if (atual === 0 && !modoX) temporizador = setTimeout(() => {
      temporizador = null;
      if (!arrasto || arrasto.inicio !== i || arrasto.eixo || !s.estado) return;
      arrasto.valor = 2;
      const casas = [...s.estado.casas];
      casas[i] = 2;
      s.mudar({ casas }, false);
      vibrar(20);
    }, TEMPO_SEGURAR);
  }
  let dedo: [number, number] = [0, 0];
  function mover(e: PointerEvent) {
    const pontos = trajeto(...dedo, e.clientX, e.clientY);
    dedo = [e.clientX, e.clientY];
    if (arrasto) for (const [x, y] of pontos) passar(x, y);
  }
  function passar(px: number, py: number) {
    if (!arrasto || !q) return;
    const el = document.elementFromPoint(px, py) as HTMLElement | null;
    const k = el?.dataset?.casa;
    if (k === undefined) return;
    let i = Number(k);
    const x0 = arrasto.inicio % q.largura, y0 = Math.floor(arrasto.inicio / q.largura);
    const x = i % q.largura, y = Math.floor(i / q.largura);
    if (!arrasto.eixo && (x !== x0 || y !== y0)) { arrasto.eixo = x !== x0 ? 'x' : 'y'; pararTempo(); }
    // Trava o traço na linha ou na coluna em que começou.
    if (arrasto.eixo === 'x') i = y0 * q.largura + x;
    if (arrasto.eixo === 'y') i = y * q.largura + x0;
    aplicar(i);
  }
  /** X automático (24/12/2026): linha ou coluna que bate com as pistas ganha X no resto. Entra no mesmo desfazer do traço. */
  let xAuto = $state(true);
  function fecharCompletas(antes: number[]) {
    if (!q || !s.estado) return;
    const L = q.largura, casas = [...s.estado.casas];
    const mudou = casas.map((v, i) => (v !== antes[i] ? i : -1)).filter((i) => i >= 0);
    const ys = [...new Set(mudou.map((i) => Math.floor(i / L)))].filter(linhaOk), xs = [...new Set(mudou.map((i) => i % L))].filter(colunaOk);
    if (!ys.length && !xs.length) return;
    sentir('peca');
    if (!xAuto) return;
    for (const y of ys) for (let x = 0; x < L; x++) if (!casas[y * L + x]) casas[y * L + x] = 2;
    for (const x of xs) for (let y = 0; y < q.altura; y++) if (!casas[y * L + x]) casas[y * L + x] = 2;
    s.mudar({ casas }, false);
  }
  function soltar() {
    pararTempo();
    if (!arrasto || !q || !s.estado) return;
    const { valor, antes } = arrasto;
    arrasto = null;
    if (valor === 1) fecharCompletas(antes);
    // Vale qualquer pintura que bata com todas as pistas, não só a guardada.
    const ok = q.linhas.every((_, y) => linhaOk(y)) && q.colunas.every((_, x) => colunaOk(x));
    if (ok) void s.terminar('vitoria');
  }

  /** Dica: primeiro um erro; senão, uma casa que já dá para deduzir olhando só uma linha ou coluna (de preferência pintada). */
  const dica = new DicaPedida(() => s.estado);
  function pedirDica() {
    if (!q || !s.estado || s.terminou) return;
    const { casas } = s.estado, L = q.largura;
    const errada = casas.findIndex((v, i) => (v === 1 && !q.solucao[i]) || (v === 2 && q.solucao[i]));
    if (errada >= 0) { dica.mostrar(errada, casas[errada] === 1 ? 'Esta casa não é pintada.' : 'Esta casa tem X, mas é pintada.'); return; }
    let reserva: [number, string] | null = null;
    const ver = (pista: number[], idx: number[], nome: string) => {
      const antes = idx.map((i) => (casas[i] === 1 ? 1 : casas[i] === 2 ? 0 : -1));
      const r = resolverLinha(pista, antes);
      if (!r) return false;
      const k = r.findIndex((v, j) => antes[j] < 0 && v === 1);
      if (k >= 0) { dica.mostrar(idx[k], `Pela ${nome}, esta casa é pintada.`); return true; }
      const z = r.findIndex((v, j) => antes[j] < 0 && v === 0);
      if (z >= 0) reserva ??= [idx[z], `Pela ${nome}, esta casa fica vazia.`];
      return false;
    };
    for (let y = 0; y < q.altura; y++) if (ver(q.linhas[y], Array.from({ length: L }, (_, x) => y * L + x), `linha ${y + 1}`)) return;
    for (let x = 0; x < L; x++) if (ver(q.colunas[x], Array.from({ length: q.altura }, (_, y) => y * L + x), `coluna ${x + 1}`)) return;
    if (reserva) dica.mostrar(...(reserva as [number, string]));
  }

  // Largura das pistas da esquerda e altura das de cima, em casas, pelo texto real.
  const larguraPistas = $derived(q ? Math.max(...q.linhas.map((l) => (l.length ? l : [0]).reduce((t, v) => t + String(v).length * 0.25, 0) + (Math.max(l.length, 1) - 1) * 0.16), 0.25) + 0.3 : 1);
  const alturaPistas = $derived(q ? Math.max(...q.colunas.map((c) => Math.max(c.length, 1))) * 0.44 + 0.25 : 1);
  onMount(async () => {
    xAuto = (await lerPreferencias('nonograma', { xAuto: true })).xAuto;
    await s.carregar();
  });
  onDestroy(() => s.destruir());
</script>

<svelte:window onpointerup={soltar} onpointercancel={soltar} />

<Casca sessao={s} titulo="Nonograma" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Nível" tituloExtras="Opções" resumoExtras={[pers.ativo && `${pers.valor} × ${pers.valor}`, xAuto && 'X automático'].filter(Boolean).join(', ') || 'Padrão'}>
  {#snippet depoisDaEscolha()}
    <CampoPersonalizado p={pers} />
    <label class="ja-regra">
      <span class="escolha"><input type="checkbox" bind:checked={xAuto} /></span>
      <span class="linha-texto"><span class="linha-titulo">X automático</span><span class="linha-descricao">Quando uma linha ou coluna bate com os números, o resto dela ganha X</span></span>
    </label>
  {/snippet}
  {#snippet rodape()}
    <button class="botao ja-botao-alternar" type="button" aria-pressed={modoX} onclick={() => (modoX = !modoX)}><Icone nome="x" /><span>{modoX ? 'Marcando X' : 'Modo X'}</span></button>
    <button class="botao" type="button" disabled={!!s.terminou} onclick={pedirDica}><Icone nome="bulb" /><span>Dica</span></button>
  {/snippet}
  {#if q && s.estado}
    <Status texto={dica.texto} />
    <div class="ja-centro">
      <div class="ja-nonograma" style="--l:{q.largura};--a:{q.altura};--pl:{larguraPistas};--pc:{alturaPistas}" onpointermove={mover} role="grid" aria-label="Nonograma" tabindex="-1">
        <div class="ja-nono-canto"></div>
        <div class="ja-nono-colunas">
          {#each q.colunas as c, x (x)}<div class="ja-nono-pista-col" data-ok={colunaOk(x) || undefined} data-quinta={x % 5 === 4 && x < q.largura - 1 || undefined}>{#each c.length ? c : [0] as v, k (k)}<span>{v}</span>{/each}</div>{/each}
        </div>
        <div class="ja-nono-linhas">
          {#each q.linhas as l, y (y)}<div class="ja-nono-pista-lin" data-ok={linhaOk(y) || undefined} data-quinta={y % 5 === 4 && y < q.altura - 1 || undefined}>{#each l.length ? l : [0] as v, k (k)}<span>{v}</span>{/each}</div>{/each}
        </div>
        <div class="ja-nono-grade">
          {#each s.estado.casas as v, i (i)}
            {const x = $derived(i % q.largura)}
            {const y = $derived(Math.floor(i / q.largura))}
            <button type="button" class="ja-nono-casa" data-casa={i} data-dica={dica.casa === i || undefined} data-v={v || undefined} data-bd={x % 5 === 4 && x < q.largura - 1 || undefined} data-bb={y % 5 === 4 && y < q.altura - 1 || undefined}
              aria-label="Linha {y + 1}, coluna {x + 1}{v === 1 ? ', pintada' : v === 2 ? ', vazia' : ''}" onpointerdown={(e) => pressionar(e, i)}>{#if v === 2}<Icone nome="x" />{/if}</button>
          {/each}
        </div>
      </div>
    </div>
  {/if}
</Casca>
