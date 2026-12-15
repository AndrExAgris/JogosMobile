<script lang="ts">
  /*
   * Pinball (14/12/2026, Arcade): uma mesa, 3 bolas. Controles pensados para o celular em pé: a tela é
   * dividida ao meio; tocar e segurar na metade esquerda levanta o flipper esquerdo, na direita o direito
   * (os dois ao mesmo tempo funcionam, cada dedo é acompanhado). Com a bola no lançador, segurar na
   * metade direita puxa a mola (quanto mais tempo, mais forte, até 1 s) e soltar lança.
   * A física roda no núcleo com subpassos; aqui só se desenha e se lê o toque.
   */
  import { onDestroy, onMount, untrack } from 'svelte';
  import { Icone } from '@ja/ui';
  import { ALTURA, CENTRO, CURSO_MOLA, GEOMETRIA, LANCADOR, LARGURA, PAREDES, PINO_DIR, PINO_ESQ, PORTA, RAIO, avancar, flipperAlto, novoPinball, pontaFlipper, puxar, type EstadoPinball } from '@ja/nucleo-acao/pinball';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir, vibrar } from '../../lib/jogo/partida.ts';
  import { lerEstatisticas } from '../../lib/estatisticas.ts';

  const ID = 'pinball';
  const s = new Sessao<Record<string, never>, EstadoPinball>(ID, { semRelogio: true, pontuacao: (e) => e.pontos });
  const OPCOES = [{ id: 'classico', titulo: 'Nova partida', descricao: 'Uma mesa, 3 bolas' }];
  const COMO = [
    'Mantenha a bola na mesa com os flippers e some pontos. São 3 bolas; quando a bola cai entre os flippers, vem a próxima.',
    'Toque e segure na metade esquerda da tela para levantar o flipper esquerdo, e na metade direita para o direito. Dá para usar os dois ao mesmo tempo. Rebater com a ponta do flipper manda a bola mais longe.',
    'Para lançar, com a bola no lançador (embaixo, à direita), puxe o dedo para baixo na metade direita da tela e solte, como uma mola: quanto mais puxar, mais forte. Segurar parado também enche a mola com o tempo.',
    'Bumpers (os círculos) valem 100, os estilingues acima dos flippers 10. Acender as três luzes do alto vale 1.000 e sobe o multiplicador (até 5×), que volta a 1× quando a bola cai.',
  ];

  let jogo: EstadoPinball | null = null;
  let placar = $state({ pontos: 0, bolas: 3, multiplicador: 1, noLancador: true });
  let pausado = $state(false);
  let recorde = $state(0);
  let tela = $state<HTMLCanvasElement>();
  let cores: Record<string, string> = {};

  function escolher() {
    void s.comecar('classico', 'Pinball', () => ({ quebra: {}, estado: novoPinball() }));
  }

  $effect(() => {
    const e = s.estado, fase = s.fase;
    untrack(() => {
      if (fase === 'jogo' && e && !jogo) {
        jogo = structuredClone($state.snapshot(e)) as EstadoPinball;
        // Ao retomar, a bola volta ao lançador (não dá para guardar a bola no meio do voo).
        if (!jogo.noLancador) { jogo.noLancador = true; jogo.naMesa = false; jogo.bola = { x: LANCADOR[0], y: LANCADOR[1], vx: 0, vy: 0 }; }
        jogo.puxando = false; jogo.carga = 0;
        jogo.flippers.forEach((f) => (f.alto = false));
        pausado = false;
        sincronizar();
        void lerEstatisticas(ID).then((t) => (recorde = t[s.variante]?.melhorPontuacao ?? 0));
        comecarLaco();
      }
      if (fase !== 'jogo') { jogo = null; pararLaco(); }
    });
  });

  function sincronizar() {
    if (!jogo) return;
    const p = placar;
    if (p.pontos !== jogo.pontos || p.bolas !== jogo.bolas || p.multiplicador !== jogo.multiplicador || p.noLancador !== jogo.noLancador) {
      placar = { pontos: jogo.pontos, bolas: jogo.bolas, multiplicador: jogo.multiplicador, noLancador: jogo.noLancador };
    }
  }
  function guardar() { if (jogo) s.mudar(structuredClone(jogo), false); }

  // Laço: física em passo fixo (1/120 s, cada um com 4 subpassos no núcleo) com acumulador, e a bola
  // desenhada interpolada entre os dois últimos passos. Assim a física não depende do ritmo da tela.
  const PASSO = 1 / 120;
  let quadro = 0, anterior = 0, rodando = false, acumulado = 0;
  let bolaAntes = { x: 0, y: 0 };
  let ultimaVibra = 0, ultimoPlacar = 0;
  function comecarLaco() {
    if (rodando) return;
    rodando = true;
    anterior = performance.now();
    acumulado = 0;
    redesenharTudo = true;
    quadro = requestAnimationFrame(laco);
  }
  function pararLaco() { rodando = false; cancelAnimationFrame(quadro); }
  /** Vibração com intervalo mínimo: cada chamada no APK cruza a ponte nativa, e uma rajada de batidas engasga. */
  function vibrarPouco(ms: number, agora: number) { if (agora - ultimaVibra > 90) { ultimaVibra = agora; vibrar(ms); } }
  function laco(t: number) {
    if (!rodando || !jogo) return;
    quadro = requestAnimationFrame(laco);
    acumulado += Math.min((t - anterior) / 1000, 0.1);
    anterior = t;
    if (!pausado && !s.terminou) {
      let mudou = false, perdeu = false;
      while (acumulado >= PASSO) {
        acumulado -= PASSO;
        bolaAntes = { x: jogo.bola.x, y: jogo.bola.y };
        const ev = avancar(jogo, PASSO);
        if (!ev.length) continue;
        mudou = true;
        if (ev.includes('luzes')) sentir('vitoria');
        else if (ev.includes('bumper')) vibrarPouco(14, t);
        else if (ev.includes('estilingue')) vibrarPouco(10, t);
        if (ev.includes('perdeu')) { perdeu = true; bolaAntes = { x: jogo.bola.x, y: jogo.bola.y }; }
        if (jogo.fim) break;
      }
      if (perdeu) { sentir('erro'); guardar(); }
      if (jogo.fim) { acumulado = 0; sincronizar(); guardar(); void s.terminar('derrota'); }
      // O placar (DOM) muda no máximo umas 8 vezes por segundo.
      else if ((mudou || placar.noLancador !== jogo.noLancador) && (perdeu || t - ultimoPlacar > 120)) { ultimoPlacar = t; sincronizar(); }
      else if (t - ultimoPlacar > 250) { ultimoPlacar = t; sincronizar(); }
    } else acumulado = 0;
    desenhar(pausado || s.terminou ? 1 : acumulado / PASSO);
  }

  function lerCores() {
    if (!tela) return;
    const st = getComputedStyle(tela);
    for (const c of ['primaria', 'primaria-texto', 'texto', 'texto-2', 'superficie', 'borda', 'fundo', 'secundaria']) cores[c] = st.getPropertyValue(`--${c}`).trim() || '#888';
    for (const c of ['teal', 'gold', 'wine', 'violet', 'orange', 'abyssal', 'steel']) cores[c] = st.getPropertyValue(`--primitive-color-${c}-action`).trim() || '#888';
    redesenharTudo = true;
  }

  // --- Desenho ---
  // A mesa parada (fundo, paredes, estilingues, guias) é pintada uma vez numa camada fora da tela. A cada
  // quadro só se repõem dessa camada os retângulos onde algo se mexe (bola, flippers, bumpers, luzes, mola)
  // e se desenham por cima as peças móveis, a partir de imagens prontas.
  let estatico: HTMLCanvasElement | null = null;
  let spriteBola: HTMLCanvasElement | null = null;
  const spriteBumper: HTMLCanvasElement[] = [];
  const spriteLuz: HTMLCanvasElement[] = [];
  let redesenharTudo = true;
  let escala = 1;
  let ctx: CanvasRenderingContext2D | null = null;
  let bolaDesenhada: { x: number; y: number } | null = null;
  type Caixa = [number, number, number, number];
  const MARGEM_FLIPPER = GEOMETRIA.LARG_FLIPPER + 58;
  const caixasFixas = (): Caixa[] => {
    if (!jogo) return [];
    const c: Caixa[] = [];
    for (const f of jogo.flippers) c.push([f.px - MARGEM_FLIPPER, f.py - MARGEM_FLIPPER, MARGEM_FLIPPER * 2, MARGEM_FLIPPER * 2]);
    for (const b of jogo.bumpers) c.push([b.x - b.r - 10, b.y - b.r - 10, b.r * 2 + 20, b.r * 2 + 20]);
    for (const l of jogo.luzes) c.push([l.x - 16, l.y - 16, 32, 32]);
    c.push([358, LANCADOR[1] - RAIO - 4, 34, ALTURA - LANCADOR[1] + RAIO + 4]); // mola
    c.push([356, 222, 36, 44]); // porta
    c.push([CENTRO - 70, 395, 140, 26]); // luzes do multiplicador
    return c;
  };

  function camada(w: number, h: number) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

  function prepararSprites(k: number) {
    const rb = RAIO * k;
    spriteBola = camada(rb * 2 + 4, rb * 2 + 4);
    let g = spriteBola.getContext('2d')!;
    const cx = rb + 2;
    const grad = g.createRadialGradient(cx - rb * 0.35, cx - rb * 0.4, rb * 0.1, cx, cx, rb);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.35, '#d9dee6'); grad.addColorStop(1, '#6b7380');
    g.fillStyle = grad; g.beginPath(); g.arc(cx, cx, rb, 0, Math.PI * 2); g.fill();
    spriteBumper.length = 0;
    for (const aceso of [false, true]) {
      const r = 24 * k, m = 10 * k, c = camada(r * 2 + m * 2, r * 2 + m * 2);
      g = c.getContext('2d')!;
      const o = r + m;
      if (aceso) { g.shadowColor = cores.gold; g.shadowBlur = 9 * k; }
      g.fillStyle = aceso ? cores.gold : cores.teal;
      g.beginPath(); g.arc(o, o, r, 0, Math.PI * 2); g.fill();
      g.shadowBlur = 0;
      g.lineWidth = 3 * k; g.strokeStyle = aceso ? '#fff' : cores['texto-2'];
      g.beginPath(); g.arc(o, o, r - 1.5 * k, 0, Math.PI * 2); g.stroke();
      const gi = g.createRadialGradient(o - r * 0.2, o - r * 0.25, 1, o, o, r * 0.5);
      gi.addColorStop(0, aceso ? '#fff' : cores.superficie); gi.addColorStop(1, cores.fundo);
      g.fillStyle = gi; g.beginPath(); g.arc(o, o, r * 0.5, 0, Math.PI * 2); g.fill();
      spriteBumper.push(c);
    }
    spriteLuz.length = 0;
    for (const acesa of [false, true]) {
      const c = camada(32 * k, 32 * k);
      g = c.getContext('2d')!;
      const o = 16 * k;
      if (acesa) { g.shadowColor = cores.gold; g.shadowBlur = 10 * k; }
      g.fillStyle = acesa ? cores.gold : cores.fundo;
      g.beginPath(); g.arc(o, o, 7 * k, 0, Math.PI * 2); g.fill();
      g.shadowBlur = 0; g.lineWidth = 2 * k; g.strokeStyle = acesa ? '#fff' : cores.borda;
      g.beginPath(); g.arc(o, o, 7 * k, 0, Math.PI * 2); g.stroke();
      spriteLuz.push(c);
    }
  }

  function pintarEstatico(w: number, h: number, k: number) {
    estatico = camada(w, h);
    const g = estatico.getContext('2d', { alpha: false })!;
    g.fillStyle = cores.fundo; g.fillRect(0, 0, w, h);
    g.setTransform(k, 0, 0, k, 0, 0);
    // Tampo: arredondado no alto pelo próprio arco, gradiente escuro com um toque da cor da mesa.
    const fundo = g.createLinearGradient(0, 0, 0, ALTURA);
    fundo.addColorStop(0, cores.abyssal);
    fundo.addColorStop(1, cores.superficie);
    g.beginPath();
    g.moveTo(10, ALTURA); g.lineTo(10, 205); g.arc(200, 205, 190, Math.PI, 0); g.lineTo(390, ALTURA); g.closePath();
    g.save(); g.fillStyle = cores.superficie; g.fill(); g.globalAlpha = 0.35; g.fillStyle = fundo; g.fill(); g.restore();
    // Setas decorativas apontando para as luzes do alto.
    g.fillStyle = cores.borda;
    for (const [x, y] of [[CENTRO, 190], [CENTRO, 214], [CENTRO, 238]]) {
      g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x + 12, y + 4); g.lineTo(x - 12, y + 4); g.closePath(); g.fill();
    }
    // Canaleta do lançador mais escura.
    g.fillStyle = cores.fundo; g.fillRect(360, 262, 28, ALTURA - 262);
    // Guias internas (até os flippers), estilingues e paredes.
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const tri of [[[62, 455], [100, 540], [62, 515]], [[306, 455], [268, 540], [306, 515]]]) {
      g.fillStyle = cores.violet;
      g.beginPath(); tri.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(tri[0][0], tri[0][1]); g.lineTo(tri[1][0], tri[1][1]); g.stroke();
    }
    g.shadowColor = cores.primaria; g.shadowBlur = 6;
    g.strokeStyle = cores['texto-2']; g.lineWidth = 5;
    g.beginPath();
    for (const sg of PAREDES) { g.moveTo(sg.a[0], sg.a[1]); g.lineTo(sg.b[0], sg.b[1]); }
    g.stroke();
    g.shadowBlur = 0;
    // Pinos dos flippers.
    g.fillStyle = cores['texto-2'];
    for (const [x, y] of [PINO_ESQ, PINO_DIR]) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
    // Luzes do multiplicador (apagadas; as acesas são desenhadas por cima).
    g.font = '700 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let m = 2; m <= 5; m++) { g.fillStyle = cores.borda; g.fillText(`${m}×`, CENTRO - 51 + (m - 2) * 34, 408); }
  }

  /** Repõe um retângulo (em unidades da mesa) a partir da camada estática. */
  function repor(c: CanvasRenderingContext2D, [x, y, w, h]: Caixa) {
    const k = escala;
    const sx = Math.max(0, Math.floor(x * k) - 1), sy = Math.max(0, Math.floor(y * k) - 1);
    const sw = Math.min(estatico!.width - sx, Math.ceil(w * k) + 3), sh = Math.min(estatico!.height - sy, Math.ceil(h * k) + 3);
    if (sw > 0 && sh > 0) c.drawImage(estatico!, sx, sy, sw, sh, sx, sy, sw, sh);
  }

  function desenhar(alfa: number) {
    if (!tela || !jogo) return;
    // Resolução limitada a 2× (acima disso o custo de pintar cresce e não se vê diferença).
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(tela.clientWidth * dpr), h = Math.round(tela.clientHeight * dpr);
    if (!w || !h) return;
    if (tela.width !== w || tela.height !== h || !ctx) {
      tela.width = w; tela.height = h;
      ctx = tela.getContext('2d', { alpha: false, desynchronized: true });
      if (!cores.fundo) lerCores();
      redesenharTudo = true;
    }
    const c = ctx!;
    if (redesenharTudo || !estatico) {
      escala = w / LARGURA;
      pintarEstatico(w, h, escala);
      prepararSprites(escala);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(estatico!, 0, 0);
      redesenharTudo = false;
      bolaDesenhada = null;
    }
    const k = escala;
    const bx = bolaAntes.x + (jogo.bola.x - bolaAntes.x) * alfa, by = bolaAntes.y + (jogo.bola.y - bolaAntes.y) * alfa;
    // Bola fora de qualquer região conhecida (ex.: voltou ao lançador): interpola só se a distância for curta.
    const bola = Math.hypot(jogo.bola.x - bolaAntes.x, jogo.bola.y - bolaAntes.y) > 40 ? { x: jogo.bola.x, y: jogo.bola.y } : { x: bx, y: by };
    c.setTransform(1, 0, 0, 1, 0, 0);
    for (const cx of caixasFixas()) repor(c, cx);
    const rb = RAIO + 3;
    if (bolaDesenhada) repor(c, [bolaDesenhada.x - rb, bolaDesenhada.y - rb, rb * 2, rb * 2]);
    repor(c, [bola.x - rb, bola.y - rb, rb * 2, rb * 2]);
    // Peças móveis.
    for (const l of jogo.luzes) { const sp = spriteLuz[l.acesa ? 1 : 0]; c.drawImage(sp, Math.round((l.x - 16) * k), Math.round((l.y - 16) * k)); }
    for (const b of jogo.bumpers) { const sp = spriteBumper[b.aceso > 0 ? 1 : 0]; c.drawImage(sp, Math.round((b.x - b.r - 10) * k), Math.round((b.y - b.r - 10) * k)); }
    c.setTransform(k, 0, 0, k, 0, 0);
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (jogo.multiplicador > 1) {
      c.font = '700 11px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = cores.gold;
      for (let m = 2; m <= jogo.multiplicador; m++) c.fillText(`${m}×`, CENTRO - 51 + (m - 2) * 34, 408);
    }
    if (jogo.naMesa) {
      c.strokeStyle = cores.borda; c.lineWidth = 4;
      c.beginPath(); c.moveTo(PORTA.a[0], PORTA.a[1]); c.lineTo(PORTA.b[0], PORTA.b[1]); c.stroke();
    }
    // Mola do lançador.
    const yMola = LANCADOR[1] + RAIO + jogo.carga * CURSO_MOLA * (jogo.noLancador ? 1 : 0);
    c.strokeStyle = cores.wine; c.lineWidth = 3;
    c.beginPath();
    for (let i = 0; i <= 6; i++) { const y = yMola + ((ALTURA - yMola) * i) / 6; c.lineTo(i % 2 ? 368 : 380, y); }
    c.stroke();
    // Flippers: corpo na cor principal com borda clara.
    for (const f of jogo.flippers) {
      const [tx, ty] = pontaFlipper(f);
      c.strokeStyle = cores['primaria-texto'] || '#fff'; c.lineWidth = GEOMETRIA.LARG_FLIPPER * 2 + 3;
      c.beginPath(); c.moveTo(f.px, f.py); c.lineTo(tx, ty); c.stroke();
      c.strokeStyle = cores.primaria; c.lineWidth = GEOMETRIA.LARG_FLIPPER * 2 - 1;
      c.beginPath(); c.moveTo(f.px, f.py); c.lineTo(tx, ty); c.stroke();
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (spriteBola) c.drawImage(spriteBola, Math.round((bola.x - RAIO) * k) - 2, Math.round((bola.y - RAIO) * k) - 2);
    bolaDesenhada = bola;
  }

  // Toque: metade esquerda e direita da área do jogo, com vários dedos.
  const dedos = new Map<number, 0 | 1>();
  let area = $state<HTMLDivElement>();
  function atualizarFlippers() {
    if (!jogo) return;
    const ladoEsq = [...dedos.values()].includes(0), ladoDir = [...dedos.values()].includes(1);
    if (jogo.noLancador) {
      flipperAlto(jogo, 0, ladoEsq);
      // Com a bola no lançador, a metade direita puxa a mola.
      const ev = puxar(jogo, ladoDir);
      if (ev === 'lancou') { vibrar(20); sincronizar(); }
      flipperAlto(jogo, 1, false);
      return;
    }
    if (jogo.flippers[0].alto !== ladoEsq && ladoEsq) vibrar(6);
    if (jogo.flippers[1].alto !== ladoDir && ladoDir) vibrar(6);
    flipperAlto(jogo, 0, ladoEsq);
    flipperAlto(jogo, 1, ladoDir);
  }
  function baixo(ev: PointerEvent) {
    if (!jogo || !area || s.terminou) return;
    ev.preventDefault();
    if (pausado) { pausado = false; anterior = performance.now(); return; }
    area.setPointerCapture(ev.pointerId);
    const r = area.getBoundingClientRect();
    const lado = ev.clientX - r.left < r.width / 2 ? 0 : 1;
    dedos.set(ev.pointerId, lado);
    if (lado === 1) inicioMola.set(ev.pointerId, ev.clientY);
    atualizarFlippers();
  }
  /** Lançador: além de segurar (a mola enche com o tempo), puxar o dedo para baixo enche na hora. */
  const inicioMola = new Map<number, number>();
  function mover(ev: PointerEvent) {
    const y0 = inicioMola.get(ev.pointerId);
    if (y0 === undefined || !jogo?.noLancador || !jogo.puxando) return;
    jogo.carga = Math.max(jogo.carga, Math.min(1, (ev.clientY - y0) / 110));
  }
  function cima(ev: PointerEvent) {
    if (!dedos.has(ev.pointerId)) return;
    dedos.delete(ev.pointerId);
    inicioMola.delete(ev.pointerId);
    atualizarFlippers();
  }
  const teclas = new Set<string>();
  function tecla(ev: KeyboardEvent, desce: boolean) {
    if (s.fase !== 'jogo' || !jogo) return;
    const lado = ['ArrowLeft', 'z', 'a'].includes(ev.key) ? 0 : ['ArrowRight', '/', 'l', 'ArrowDown', ' '].includes(ev.key) ? 1 : -1;
    if (ev.key === 'p' && desce) { pausar(); return; }
    if (lado < 0) return;
    ev.preventDefault();
    const id = -1 - lado;
    if (desce && !teclas.has(ev.key)) { teclas.add(ev.key); dedos.set(id, lado as 0 | 1); atualizarFlippers(); }
    if (!desce) { teclas.delete(ev.key); dedos.delete(id); atualizarFlippers(); }
  }
  function pausar() {
    if (!jogo || s.terminou) return;
    pausado = !pausado;
    dedos.clear();
    atualizarFlippers();
    if (pausado) guardar();
    else anterior = performance.now();
  }
  const aoEsconder = () => { if (document.visibilityState === 'hidden' && jogo && !pausado && !s.terminou) { pausado = true; dedos.clear(); atualizarFlippers(); guardar(); } };
  const aoTema = new MutationObserver(() => lerCores());

  onMount(async () => {
    document.addEventListener('visibilitychange', aoEsconder);
    aoTema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-familia', 'data-superficie'] });
    await s.carregar();
  });
  onDestroy(() => {
    if (jogo && !jogo.fim) guardar();
    pararLaco();
    aoTema.disconnect();
    document.removeEventListener('visibilitychange', aoEsconder);
    s.destruir();
  });
</script>

<svelte:window onkeydown={(e) => tecla(e, true)} onkeyup={(e) => tecla(e, false)} />

<Casca fimNeutro sessao={s} titulo="Pinball" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Pinball" semRelogio semDesfazer
  tituloFim={s.recorde ? 'Novo recorde!' : 'Fim de jogo'}
  textoFim={`${placar.pontos.toLocaleString('pt-BR')} pontos.`}>
  {#snippet faixa()}
    <span class="ja-placar-item"><span class="ja-numero">{placar.pontos.toLocaleString('pt-BR')}</span> pontos</span>
  {/snippet}
  {#snippet centro()}
    <span class="ja-placar-item">Bola <span class="ja-numero">{Math.min(3, 4 - placar.bolas)}</span> de 3{placar.multiplicador > 1 ? ` · ${placar.multiplicador}×` : ''}</span>
  {/snippet}
  {#snippet rodape()}
    <button class="botao" type="button" disabled={!!s.terminou} onclick={pausar}>
      <Icone nome={pausado ? 'player-play' : 'player-pause'} /><span>{pausado ? 'Continuar' : 'Pausar'}</span>
    </button>
    <span class="ja-arcade-recorde">Recorde {Math.max(recorde, placar.pontos).toLocaleString('pt-BR')}</span>
  {/snippet}
  <div class="ja-arcade">
    <div class="ja-pinball" bind:this={area} role="application" aria-label="Mesa do Pinball: segure à esquerda ou à direita para os flippers"
      onpointerdown={baixo} onpointermove={mover} onpointerup={cima} onpointercancel={cima} oncontextmenu={(e) => e.preventDefault()}>
      <canvas bind:this={tela} class="ja-arcade-tela"></canvas>
      {#if pausado && !s.terminou}<span class="ja-arcade-aviso">Pausado: toque para continuar</span>
      {:else if placar.noLancador && !s.terminou}<span class="ja-arcade-aviso ja-pinball-dica">Puxe para baixo à direita e solte</span>{/if}
    </div>
  </div>
</Casca>
