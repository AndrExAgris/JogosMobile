<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { NOMES_REGRAS, candidatos, combinacaoImpossivel, casasProibidas, conflitos, dicaSudoku, efeitoDoNumero, type DicaSudoku, type Dificuldade, type Quebra, type Regra } from '@ja/nucleo-grade/sudoku';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Dialogo from '../../lib/jogo/Dialogo.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { gerarNoFundo } from '../../lib/jogo/gerar.ts';
  import { lerPreferencias, salvarPreferencias } from '../../lib/jogo/partida.ts';
  import { vibrar, sentir, tremer } from '../../lib/sensacao.ts';
  import { trajeto } from '../../lib/jogo/trajeto.ts';
  import { TEMPO_SEGURAR } from '../../lib/jogo/segurar.ts';

  /** `semVidas`: regra extra "Sem vidas" (13/12/2026). `dicas`: quantas dicas foram pedidas (contam mesmo sem aplicar). */
  interface Estado { grade: number[]; notas: number[]; erros: number; semVidas?: boolean; dicas?: number }

  const ID = 'sudoku';
  /** Vidas (pedido do André, 02/12/2026): o terceiro erro acaba a partida; desfazer não devolve a vida. */
  const VIDAS = 3;
  const s = new Sessao<Quebra, Estado>(ID, { manter: (atual, volta) => ({ ...volta, erros: Math.max(atual.erros, volta.erros), dicas: Math.max(atual.dicas ?? 0, volta.dicas ?? 0) }) });
  /** Regra extra sem efeito no gerador: modo tranquilo, sem vidas. Os erros ficam em vermelho, mas não contam nem travam (14/12/2026). */
  const SEM_VIDAS = 'sem-vidas';
  const TODAS: Regra[] = ['diagonais', 'anti-rei', 'anti-cavalo', 'nao-consecutivo', 'killer', 'kropki', 'xv', 'par-impar', 'termometro', 'palindromo'];
  const DIFS: { id: Dificuldade; nome: string }[] = [
    { id: 'facil', nome: 'Fácil' }, { id: 'medio', nome: 'Médio' }, { id: 'dificil', nome: 'Difícil' },
  ];
  const DIGITOS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  let dificuldade = $state<Dificuldade>('medio');
  let selecionada = $state(-1);
  /** Casas escolhidas arrastando o dedo (seleção livre). Com mais de uma, o teclado vale para todas. */
  let grupo = $state<number[]>([]);
  const varias = $derived(grupo.length > 1);
  /** Dígito escolhido (0 = nenhum): fica destacado no tabuleiro, tanto nos números quanto nas notas, nos dois modos. */
  let ativo = $state(0);
  let folhaNotas = $state(false);
  /** Modo Notas: o teclado escreve anotações em vez do número. */
  let modoNotas = $state(false);
  /** Regra aberta na folha de explicação. */
  let regraAberta = $state<Regra | null>(null);
  /** Regras marcadas na escolha (as do gerador e o "Sem vidas"). */
  let marcadas = $state<(Regra | typeof SEM_VIDAS)[]>([]);
  /** Dígito travado (tocar e segurar no teclado): cada casa tocada recebe o número ou a nota, conforme o modo Notas. */
  let travado = $state(0);
  let segurou = false;
  let temporizador: ReturnType<typeof setTimeout> | undefined;

  const q = $derived(s.quebra);
  const e = $derived(s.estado);
  /** Números do jogador que não são os da solução: ficam em vermelho e travam o resto até sumirem. */
  const semVidas = $derived(!!e?.semVidas);
  /** Sem vidas, ficam em vermelho os conflitos com as regras (repetido na linha, soma passada...) e os números diferentes da solução, sem custar nada. */
  const erradas = $derived.by(() => {
    if (!q || !e) return new Set<number>();
    const diferentes = e.grade.map((v, i) => (v && !q.dadas[i] && v !== q.solucao[i] ? i : -1)).filter((i) => i >= 0);
    return e.semVidas ? new Set([...[...conflitos(q.regras, e.grade, q)].filter((i) => !q.dadas[i]), ...diferentes]) : new Set(diferentes);
  });
  /** Com um número errado na grade, só a casa dele aceita mudança (apagar ou desfazer). Sem vidas, nada trava. */
  function travadoPorErro(casa = -1): boolean {
    if (semVidas || !erradas.size || erradas.has(casa)) return false;
    window.OpenDesign.toast({ tipo: 'aviso', texto: 'Apague ou desfaça o número errado (em vermelho) antes de continuar.' });
    vibrar(30);
    return true;
  }
  /*
   * Dica inteligente (13/12/2026): a dedução vem em passos, mostrados no próprio tabuleiro (candidatos de
   * cada casa, áreas e casas do raciocínio, candidatos que saem riscados em vermelho). No último passo, o
   * jogador aplica a jogada ou não; a dica conta como usada nos dois casos. Sem vidas e com número errado
   * na grade, a dica aponta o número errado.
   */
  let dica = $state<DicaSudoku | null>(null);
  let dicaErro = $state(-1);
  let passoDica = $state(0);
  const passo = $derived(dica?.passos[passoDica] ?? null);
  const emDica = $derived(!!dica || dicaErro >= 0);
  const areaDica = $derived(new Set(passo?.unidades.flat() ?? []));
  const chaveDica = $derived(new Set(passo?.chave ?? (dicaErro >= 0 ? [dicaErro] : [])));
  const elimDica = $derived(new Set((passo?.eliminadas ?? []).map(([c, d]) => c * 10 + d)));
  const marcDica = $derived(new Set((passo?.marcados ?? []).map(([c, d]) => c * 10 + d)));
  function pedirDica() {
    if (!q || !e || s.terminou || travadoPorErro()) return;
    const errada = e.grade.findIndex((v, i) => v && !q.dadas[i] && v !== q.solucao[i]);
    const d = errada >= 0 ? null : dicaSudoku(q.regras, e.grade, q, q.solucao);
    if (errada < 0 && !d) return;
    s.mudar({ ...e, dicas: (e.dicas ?? 0) + 1 }, false);
    travado = 0;
    grupo = [];
    selecionada = -1;
    passoDica = 0;
    dicaErro = errada;
    dica = d;
  }
  function fecharDica() { dica = null; dicaErro = -1; }
  function usarDica() {
    const d = dica, err = dicaErro;
    fecharDica();
    if (err >= 0 && e) { selecionada = err; grupo = [err]; apagar(); return; }
    if (d) { modoNotas = false; selecionada = d.casa; grupo = [d.casa]; escrever(d.digito, d.casa, true); }
  }
  /** Quantos de cada dígito ainda faltam na grade. */
  const faltam = $derived(DIGITOS.map((d) => (e ? Math.max(0, 9 - e.grade.filter((v) => v === d).length) : 9)));
  const nomeDificuldade = $derived(DIFS.find((d) => s.variante.endsWith(`-${d.id}`))?.nome ?? '');
  const comoJogar = $derived([
    'Preencha a grade com os dígitos de 1 a 9: cada linha, coluna e caixa 3 × 3 tem todos eles, sem repetir.',
    ...(q?.regras ?? []).map((r) => `${NOMES_REGRAS[r].nome}: ${NOMES_REGRAS[r].descricao}`),
    'Toque numa casa e depois num dígito. Com Anotar escolhido, o dígito vira uma anotação pequena (toque de novo para tirar). O número embaixo de cada dígito diz quantos ainda faltam.',
    'Número já escrito não é trocado sem querer: para pôr outro na mesma casa, primeiro tire o que está lá (toque de novo no mesmo dígito, Apagar ou Desfazer).',
    'As etiquetas acima da grade são as regras extras da partida: toque numa para ver a explicação com um exemplo.',
    'Toque e segure um dígito do teclado para travá-lo: a partir daí, cada casa tocada recebe esse número (ou, em Anotar, ganha e perde essa nota). O dígito travado mostra um cadeado e continua travado ao trocar entre Escrever e Anotar. Toque de novo no dígito travado para soltar.',
    'Sem dígito travado, arraste o dedo pela grade para escolher várias casas de uma vez (qualquer caminho). O dígito tocado vai para as vazias: se todas já tinham esse dígito, sai de todas.',
    'Com um dígito travado, toque numa casa e arraste o dedo: todas as casas por onde passar recebem o número (ou a nota). Se a primeira casa já tinha, o arrasto apaga.',
    'Ao escolher uma casa, ficam em cinza todas as casas que não podem ter o mesmo número que ela, pelas regras da partida.',
    'O dígito escolhido fica destacado no tabuleiro, nos números e nas notas.',
    `Você tem ${VIDAS} vidas: cada número que não é o da solução fica em vermelho e custa uma vida (desfazer não devolve). Com um número errado na grade, apague ou desfaça antes de continuar. No terceiro erro, a partida acaba.`,
    'Travou? O botão Dica analisa o tabuleiro e mostra, no próprio tabuleiro, uma dedução que leva ao próximo número: o nome da técnica, como ela funciona e as casas e notas envolvidas, em passos quando precisa de mais de uma. Todo puzzle sai só com lógica, sem chute. No fim, você escolhe se aplica a jogada; a dica conta como usada de qualquer jeito.',
    'Para escolher várias casas, arraste o dedo por elas ou toque e segure numa casa e depois em outras (mesmo longe). Com várias casas escolhidas, o número ou a nota vai para todas as vazias.',
    'Regras: sem nada marcado, é o jogo normal. Cada regra marcada modifica a partida. "Sem vidas" é o modo tranquilo: os erros aparecem em vermelho, mas não custam vida nem travam o jogo.',
    'O botão de notas preenche as anotações de todas as casas vazias: só os candidatos possíveis (pelos números da grade e pelas regras extras, como a ordem do termômetro e as somas do killer) ou de 1 a 9.',
  ]);

  const linha = (i: number) => Math.floor(i / 9);
  const coluna = (i: number) => i % 9;
  const caixa = (i: number) => Math.floor(linha(i) / 3) * 3 + Math.floor(coluna(i) / 3);
  /** Casas que não podem repetir o dígito de cada casa (linha, coluna, caixa e regras extras). */
  const proibidas = $derived(q ? casasProibidas(q.regras, q).map((v) => new Set(v)) : []);
  function relacionada(i: number, casa = selecionada) {
    if (casa < 0 || i === casa || varias || emDica) return false;
    return proibidas[casa]?.has(i) ?? (linha(i) === linha(casa) || coluna(i) === coluna(casa) || caixa(i) === caixa(casa));
  }
  const editavel = $derived(!!q && !!e && selecionada >= 0 && !q.dadas[selecionada] && !s.terminou);

  function escolher() {
    const regras: Regra[] = TODAS.filter((r) => marcadas.includes(r));
    const sv = marcadas.includes(SEM_VIDAS);
    void salvarPreferencias(ID, { dificuldade, marcadas: [...marcadas] });
    const nomeDif = DIFS.find((d) => d.id === dificuldade)!.nome;
    const nome = [...(regras.length ? regras.map((r) => NOMES_REGRAS[r].nome) : ['Clássico']), ...(sv ? ['Sem vidas'] : [])].join(' + ');
    selecionada = -1;
    grupo = [];
    ativo = 0;
    travado = 0;
    fecharDica();
    void s.comecar(`${regras.length ? regras.join('+') : 'classico'}${sv ? '+sem-vidas' : ''}-${dificuldade}`, `${nome}, ${nomeDif}`, async () => {
      const quebra = await gerarNoFundo<Quebra>('sudoku', () => ({ regras, dificuldade, semente: sementeNova(), prazo: 5000 }));
      return { quebra, estado: { grade: quebra.dadas.slice(), notas: new Array(81).fill(0), erros: 0, semVidas: sv, dicas: 0 } };
    });
  }

  function alternarRegra(r: Regra | typeof SEM_VIDAS) {
    marcadas = marcadas.includes(r) ? marcadas.filter((x) => x !== r) : [...marcadas, r];
  }

  /** Casa com outro número: nada é escrito por cima (30/12/2026). A casa balança e o aviso diz como trocar. */
  function avisarOcupada(casa: number) {
    if (arrasto && arrasto.feitas.size > 1) return; // no arrasto, as ocupadas do caminho são só puladas
    tremer(document.querySelector(`.ja-sudoku [data-i="${casa}"]`));
    vibrar(30);
    window.OpenDesign.toast({ tipo: 'aviso', texto: `Esta casa já tem o ${e?.grade[casa]}. Apague antes de pôr outro número.` });
  }

  /** Escreve (ou apaga) o número. `quer`: true só escreve, false só apaga, undefined alterna. `guardar`: entra no desfazer. */
  function escrever(d: number, casa = selecionada, quer?: boolean, guardar = true) {
    ativo = d;
    if (!q || !e || casa < 0 || q.dadas[casa] || s.terminou) return;
    selecionada = casa;
    const tem = e.grade[casa] === d;
    if (quer === tem) return;
    if (efeitoDoNumero(e.grade, q.dadas, [casa], d).barradas.length) { avisarOcupada(casa); return; }
    if (travadoPorErro(casa)) return;
    const grade = [...e.grade], notas = [...e.notas];
    let erros = e.erros;
    if (tem) grade[casa] = 0;
    else {
      grade[casa] = d;
      notas[casa] = 0;
      if (q.solucao[casa] !== d && !e.semVidas) { erros++; sentir('erro'); tremer(document.querySelector('.ja-sudoku')); } else sentir('peca');
      // Tira a nota desse dígito das casas que não podem repetir o número.
      for (const v of proibidas[casa] ?? []) notas[v] &= ~(1 << d);
    }
    s.mudar({ ...e, grade, notas, erros }, guardar);
    if (!tem) comemorar(grade, [casa]);
    fimDaJogada(grade, erros);
  }

  /** Casas da linha, coluna ou caixa que acabou de ficar completa e certa (com a ordem da onda, a partir da casa escrita). */
  let completas = $state<Map<number, number>>(new Map());
  let limpaCompletas: ReturnType<typeof setTimeout> | undefined;
  function comemorar(grade: number[], casas: number[]) {
    if (!q || grade.every((v, i) => v === q.solucao[i])) return; // o fim da partida já tem a festa dele
    const m = new Map<number, number>();
    for (const c of casas) for (const parte of [linha, coluna, caixa]) {
      const g = Array.from({ length: 81 }, (_, i) => i).filter((i) => parte(i) === parte(c));
      if (!g.every((i) => grade[i] === q.solucao[i])) continue;
      for (const i of g) m.set(i, Math.max(Math.abs(linha(i) - linha(c)), Math.abs(coluna(i) - coluna(c))));
    }
    if (!m.size) return;
    completas = m;
    sentir('acerto');
    clearTimeout(limpaCompletas);
    limpaCompletas = setTimeout(() => (completas = new Map()), 900);
  }

  function fimDaJogada(grade: number[], erros: number) {
    if (!q) return;
    if (erros >= VIDAS && !e?.semVidas) void s.terminar('derrota');
    else if (grade.every((v, i) => v === q.solucao[i])) void s.terminar('vitoria');
  }

  function anotar(d: number, casa = selecionada, quer?: boolean, guardar = true) {
    ativo = d;
    if (!q || !e || casa < 0 || q.dadas[casa] || e.grade[casa] || s.terminou) return;
    const tem = !!(e.notas[casa] & (1 << d));
    if (quer === tem) return;
    if (travadoPorErro()) return;
    const notas = [...e.notas];
    notas[casa] ^= 1 << d;
    s.mudar({ ...e, notas }, guardar);
  }

  /** Dígito nas várias casas escolhidas, num passo só do desfazer: se todas já têm, tira de todas. */
  function aplicarNoGrupo(d: number, notasModo: boolean) {
    ativo = d;
    if (!q || !e || s.terminou) return;
    const casas = grupo.filter((c) => !q.dadas[c] && (!notasModo || !e.grade[c]));
    if (!casas.length || travadoPorErro()) return;
    const grade = [...e.grade], notas = [...e.notas];
    let erros = e.erros;
    if (notasModo) {
      const todas = casas.every((c) => notas[c] & (1 << d));
      for (const c of casas) notas[c] = todas ? notas[c] & ~(1 << d) : notas[c] | (1 << d);
    } else {
      const efeito = efeitoDoNumero(grade, q.dadas, casas, d);
      if (efeito.acao === 'nada') { if (efeito.barradas.length) avisarOcupada(efeito.barradas[0]); return; }
      for (const c of efeito.casas) {
        if (efeito.acao === 'apagar') { grade[c] = 0; continue; }
        grade[c] = d;
        notas[c] = 0;
        if (q.solucao[c] !== d && !e.semVidas) erros++;
        for (const v of proibidas[c] ?? []) notas[v] &= ~(1 << d);
      }
      if (erros > e.erros) { sentir('erro'); tremer(document.querySelector('.ja-sudoku')); }
    }
    s.mudar({ ...e, grade, notas, erros });
    if (!notasModo) comemorar(grade, casas);
    fimDaJogada(grade, erros);
  }

  /*
   * Seleção de várias casas (13/12/2026):
   *  - arrastar o dedo (com ou sem segurar antes) escolhe as casas do caminho;
   *  - tocar e segurar numa casa a soma à seleção (ou tira, se já estava); segurar em outra, mesmo longe, soma também;
   *  - depois de um toque longo, o arrasto soma o caminho à seleção em vez de começar outra.
   * Com várias casas, o dígito escrito vale para todas e a seleção continua.
   */
  let escolhendo = false;
  let arrastou = false;
  let inicioEscolha = -1;
  let somar = false;
  let temporizadorCasa: ReturnType<typeof setTimeout> | undefined;
  function seguraCasa(i: number) {
    temporizadorCasa = undefined;
    if (!escolhendo || arrastou || !q || !e) return;
    vibrar(25);
    ignorarClique = true;
    somar = true;
    const base = grupo.length ? grupo : selecionada >= 0 ? [selecionada] : [];
    if (base.includes(i) && base.length > 1) {
      grupo = base.filter((c) => c !== i);
      selecionada = grupo[grupo.length - 1];
    } else {
      grupo = base.includes(i) ? base : [...base, i];
      selecionada = i;
    }
  }
  // Arrastar com um dígito travado: aplica (ou apaga, se a primeira casa já tinha) em todas as casas do caminho.
  let arrasto: { quer: boolean; feitas: Set<number>; guardou: boolean } | null = null;
  let ignorarClique = false;
  function aplicarTravado(i: number) {
    if (!travado || !arrasto || arrasto.feitas.has(i)) return;
    arrasto.feitas.add(i);
    const antes = s.estado;
    if (modoNotas) anotar(travado, i, arrasto.quer, !arrasto.guardou);
    else escrever(travado, i, arrasto.quer, !arrasto.guardou);
    if (s.estado !== antes) arrasto.guardou = true;
    selecionada = i;
  }
  function casaNoPonto(x: number, y: number): number {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-i]');
    return el ? Number(el.dataset.i) : -1;
  }
  function iniciarArrasto(ev: PointerEvent) {
    if (!e || !q || s.terminou || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    const i = casaNoPonto(ev.clientX, ev.clientY);
    if (i < 0) return;
    if (emDica) return;
    ultimoPonto = [ev.clientX, ev.clientY];
    if (!travado) {
      escolhendo = true;
      arrastou = false;
      somar = false;
      inicioEscolha = i;
      clearTimeout(temporizadorCasa);
      temporizadorCasa = setTimeout(() => seguraCasa(i), TEMPO_SEGURAR);
      (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
      return;
    }
    const tem = modoNotas ? !!(e.notas[i] & (1 << travado)) : e.grade[i] === travado;
    arrasto = { quer: !tem, feitas: new Set(), guardou: false };
    ignorarClique = true;
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    aplicarTravado(i);
  }
  let ultimoPonto: [number, number] = [0, 0];
  function moverArrasto(ev: PointerEvent) {
    if (!escolhendo && !arrasto) return;
    const [x0, y0] = ultimoPonto;
    ultimoPonto = [ev.clientX, ev.clientY];
    for (const [x, y] of trajeto(x0, y0, ev.clientX, ev.clientY)) passarPor(x, y);
  }
  function passarPor(x: number, y: number) {
    if (escolhendo) {
      const i = casaNoPonto(x, y);
      if (i < 0 || (arrastou && grupo.includes(i)) || (!arrastou && i === inicioEscolha)) return;
      // Só vira seleção múltipla quando o dedo sai da primeira casa. Depois de um toque longo, o caminho soma à seleção.
      if (!arrastou) {
        arrastou = true;
        clearTimeout(temporizadorCasa);
        grupo = somar ? (grupo.includes(inicioEscolha) ? grupo : [...grupo, inicioEscolha]) : [inicioEscolha];
      }
      if (grupo.includes(i)) return;
      grupo = [...grupo, i];
      selecionada = i;
      ignorarClique = true;
      return;
    }
    if (!arrasto) return;
    const i = casaNoPonto(x, y);
    if (i >= 0) aplicarTravado(i);
  }
  function fimArrasto(ev?: PointerEvent) {
    clearTimeout(temporizadorCasa);
    // Toque simples (sem arrastar nem segurar): com a captura do ponteiro na grade, o clique pode não chegar à casa.
    if (ev?.type === 'pointerup' && escolhendo && !arrastou && !somar && inicioEscolha >= 0) {
      ignorarClique = false;
      tocarCasa(inicioEscolha);
      ignorarClique = true;
    }
    escolhendo = false;
    arrasto = null;
    // O clique que vem depois do toque já foi tratado pelo arrasto.
    setTimeout(() => (ignorarClique = false), 60);
  }

  function apagar() {
    if (varias && q && e && !s.terminou) {
      const casas = grupo.filter((c) => !q.dadas[c]);
      const grade = [...e.grade], notas = [...e.notas];
      for (const c of casas) { grade[c] = 0; notas[c] = 0; }
      s.mudar({ ...e, grade, notas });
      return;
    }
    if (!editavel || !e || (!e.grade[selecionada] && !e.notas[selecionada])) return;
    const grade = [...e.grade], notas = [...e.notas];
    grade[selecionada] = 0;
    notas[selecionada] = 0;
    s.mudar({ ...e, grade, notas });
  }

  function preencherNotas(soCandidatos: boolean) {
    folhaNotas = false;
    if (!q || !e || s.terminou || travadoPorErro()) return;
    const cand = soCandidatos ? candidatos(q.regras, e.grade, q) : null;
    const notas = e.grade.map((v, i) => (v ? 0 : cand ? cand[i] : 0x3fe));
    s.mudar({ ...e, notas });
  }

  function tocarCasa(i: number) {
    if (ignorarClique) { ignorarClique = false; return; }
    if (emDica) return;
    selecionada = i;
    grupo = [i];
    if (travado) {
      if (modoNotas) anotar(travado, i);
      else escrever(travado, i);
      return;
    }
    const v = e?.grade[i];
    if (v) ativo = v;
  }

  // Teclas: toque curto escreve; tocar e segurar trava o dígito.
  function pressionarTecla(d: number) {
    segurou = false;
    clearTimeout(temporizador);
    temporizador = setTimeout(() => {
      segurou = true;
      travado = travado === d ? 0 : d;
      ativo = d;
      vibrar(30);
    }, 420);
  }
  function soltarTecla() {
    clearTimeout(temporizador);
  }
  function tocarTecla(d: number) {
    if (segurou) { segurou = false; return; }
    if (travado) {
      travado = travado === d ? 0 : d;
      ativo = d;
      return;
    }
    if (varias) aplicarNoGrupo(d, modoNotas);
    else if (modoNotas) anotar(d);
    else escrever(d);
  }

  function aoTecla(ev: KeyboardEvent) {
    if (s.fase !== 'jogo' || emDica) return;
    if (/^[1-9]$/.test(ev.key) && varias) { aplicarNoGrupo(Number(ev.key), modoNotas || ev.shiftKey || ev.altKey); return; }
    if (/^[1-9]$/.test(ev.key)) { if (ev.shiftKey || ev.altKey) anotar(Number(ev.key)); else escrever(Number(ev.key)); return; }
    if (ev.key === 'Backspace' || ev.key === 'Delete' || ev.key === '0') { apagar(); return; }
    if ((ev.ctrlKey || ev.metaKey) && ev.key === 'z') { s.desfazer(); return; }
    if ((ev.ctrlKey || ev.metaKey) && ev.key === 'y') { s.refazer(); return; }
    const mov: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 };
    if (mov[ev.key] !== undefined) {
      ev.preventDefault();
      const n = (selecionada < 0 ? 40 : selecionada) + mov[ev.key];
      if (n >= 0 && n < 81) tocarCasa(n);
    }
  }

  // Bordas das gaiolas do killer: segmentos internos (recuados) entre casas de gaiolas diferentes.
  const linhasGaiolas = $derived.by(() => {
    if (!q?.gaiolas.length) return [];
    const dono = new Array(81).fill(-1);
    q.gaiolas.forEach((g, k) => g.casas.forEach((c) => (dono[c] = k)));
    const L: string[] = [];
    const r = 0.08;
    for (let i = 0; i < 81; i++) {
      const x = coluna(i), y = linha(i), d = dono[i];
      if (y === 0 || dono[i - 9] !== d) L.push(`M${x + r} ${y + r}H${x + 1 - r}`);
      if (y === 8 || dono[i + 9] !== d) L.push(`M${x + r} ${y + 1 - r}H${x + 1 - r}`);
      if (x === 0 || dono[i - 1] !== d) L.push(`M${x + r} ${y + r}V${y + 1 - r}`);
      if (x === 8 || dono[i + 1] !== d) L.push(`M${x + 1 - r} ${y + r}V${y + 1 - r}`);
    }
    return L;
  });
  const somaNaCasa = $derived.by(() => {
    const m = new Map<number, number>();
    for (const g of q?.gaiolas ?? []) m.set(Math.min(...g.casas), g.soma);
    return m;
  });

  const EXEMPLOS: Record<Regra, string> = {
    diagonais: 'No exemplo, o 3 não pode aparecer de novo na mesma diagonal.',
    'anti-rei': 'Nenhuma das oito casas em volta do 5 pode ter outro 5.',
    'anti-cavalo': 'O 5 de baixo proíbe o 5 na casa a um salto de cavalo (duas para cima, uma para o lado).',
    'nao-consecutivo': '4 e 5 lado a lado não pode: são seguidos.',
    killer: 'As três casas da gaiola somam 15 e não repetem dígito (por exemplo, 4, 5 e 6).',
    kropki: 'Em cima, 3 e 4 são seguidos (bolinha branca). Embaixo, 6 é o dobro de 3 (bolinha preta).',
    xv: 'Em cima, 3 + 7 = 10 (X). Embaixo, 1 + 4 = 5 (V).',
    'par-impar': 'O 7 está no círculo (ímpar) e o 4, no quadrado (par).',
    termometro: 'Do bulbo para a ponta, cada dígito é maior que o anterior: 2, 5, 8.',
    palindromo: 'A linha lida de uma ponta à outra dá 3, 7, 3: o mesmo nos dois sentidos.',
  };

  /*
   * Escolha do modo (13/12/2026): uma opção só ("Jogar"); à esquerda do botão Regras, um rótulo diz
   * "Jogo normal" ou quantas modificações a partida terá. Marcou regras, a partida já sai modificada;
   * para jogar uma regra sozinha, basta marcar só ela.
   */
  const nModificacoes = $derived(marcadas.length);
  /** Regras marcadas que juntas não têm solução nenhuma (aviso na lista de regras). */
  const impossivel = $derived(combinacaoImpossivel(marcadas));
  const rotuloModo = $derived({ titulo: 'Partida', valor: nModificacoes === 0 ? 'Jogo normal' : nModificacoes === 1 ? '1 modificação' : `${nModificacoes} modificações` });
  const resumoRegras = $derived(marcadas.length ? [...TODAS.filter((r) => marcadas.includes(r)).map((r) => NOMES_REGRAS[r].nome), ...(marcadas.includes(SEM_VIDAS) ? ['Sem vidas'] : [])].join(', ') : 'Nenhuma');
  const opcoes = [{ id: 'jogar', titulo: 'Sudoku', descricao: 'Com as regras marcadas' }];

  // Desenho das pistas: pontos, termômetros e marcas de par e ímpar.
  const centroCasa = (c: number): [number, number] => [coluna(c) + 0.5, linha(c) + 0.5];

  onMount(async () => {
    const pref = await lerPreferencias(ID, { dificuldade: 'medio' as Dificuldade, marcadas: [] as (Regra | typeof SEM_VIDAS)[] });
    dificuldade = pref.dificuldade;
    marcadas = (pref.marcadas ?? []).filter((r) => r === SEM_VIDAS || TODAS.includes(r as Regra));
    await s.carregar();
  });
  onDestroy(() => { clearTimeout(temporizador); clearTimeout(temporizadorCasa); clearTimeout(limpaCompletas); s.destruir(); });
</script>

<svelte:window onkeydown={aoTecla} />

<!-- Desenho de cada regra, pequeno nas etiquetas e grande na explicação (só cores do sistema). -->
{#snippet desenhoRegra(r: Regra, grande: boolean)}
  <svg class={['ja-regra-desenho', grande && 'ja-regra-desenho-grande']} viewBox="0 0 30 30" aria-hidden="true">
    {#if r === 'diagonais'}
      <rect x="1" y="1" width="28" height="28" rx="2" class="rd-grade" /><path d="M2 2L28 28M28 2L2 28" class="rd-traco" />
      {#if grande}<text x="8" y="10" class="rd-num">3</text><text x="22" y="24" class="rd-num rd-ruim">3</text>{/if}
    {:else if r === 'anti-rei'}
      {#each [0, 1, 2] as y (y)}{#each [0, 1, 2] as x (x)}<rect x={1 + x * 9.4} y={1 + y * 9.4} width="9.4" height="9.4" class={x === 1 && y === 1 ? 'rd-centro' : 'rd-vizinha'} />{/each}{/each}
      <text x="15" y="15.5" class="rd-num">5</text>
    {:else if r === 'anti-cavalo'}
      {#each [0, 1, 2] as y (y)}{#each [0, 1, 2] as x (x)}<rect x={1 + x * 9.4} y={1 + y * 9.4} width="9.4" height="9.4" class="rd-grade" />{/each}{/each}
      <path d="M5.7 24.5V5.7H15" class="rd-seta" /><text x="5.7" y="25" class="rd-num">5</text><text x="15" y="6.2" class="rd-num rd-ruim">5</text>
    {:else if r === 'nao-consecutivo'}
      <rect x="1" y="8" width="14" height="14" class="rd-grade" /><rect x="15" y="8" width="14" height="14" class="rd-grade" />
      <text x="8" y="15.5" class="rd-num">4</text><text x="22" y="15.5" class="rd-num rd-ruim">5</text>
    {:else if r === 'killer'}
      <rect x="1" y="1" width="28" height="28" class="rd-grade" /><path d="M15 1V29M1 15H29" class="rd-fina" /><path d="M3 3H27V13H13V27H3Z" class="rd-gaiola" />
      <text x="4.5" y="7" class="rd-soma">15</text>
    {:else if r === 'kropki'}
      <rect x="1" y="1" width="14" height="14" class="rd-grade" /><rect x="15" y="1" width="14" height="14" class="rd-grade" />
      <rect x="1" y="15" width="14" height="14" class="rd-grade" /><rect x="15" y="15" width="14" height="14" class="rd-grade" />
      <circle cx="15" cy="8" r="2.6" class="rd-branca" /><circle cx="15" cy="22" r="2.6" class="rd-preta" />
      {#if grande}<text x="8" y="8.5" class="rd-num">3</text><text x="22" y="8.5" class="rd-num">4</text><text x="8" y="22.5" class="rd-num">3</text><text x="22" y="22.5" class="rd-num">6</text>{/if}
    {:else if r === 'xv'}
      <rect x="1" y="1" width="14" height="14" class="rd-grade" /><rect x="15" y="1" width="14" height="14" class="rd-grade" />
      <rect x="1" y="15" width="14" height="14" class="rd-grade" /><rect x="15" y="15" width="14" height="14" class="rd-grade" />
      <text x="15" y="8.5" class="rd-letra">X</text><text x="15" y="22.5" class="rd-letra">V</text>
      {#if grande}<text x="7" y="8.5" class="rd-num">3</text><text x="23" y="8.5" class="rd-num">7</text><text x="7" y="22.5" class="rd-num">1</text><text x="23" y="22.5" class="rd-num">4</text>{/if}
    {:else if r === 'par-impar'}
      <rect x="1" y="8" width="14" height="14" class="rd-grade" /><rect x="15" y="8" width="14" height="14" class="rd-grade" />
      <circle cx="8" cy="15" r="5.5" class="rd-paridade" /><rect x="16.5" y="9.5" width="11" height="11" rx="1" class="rd-paridade" />
      {#if grande}<text x="8" y="15.5" class="rd-num">7</text><text x="22" y="15.5" class="rd-num">4</text>{/if}
    {:else if r === 'termometro'}
      <rect x="1" y="1" width="28" height="28" class="rd-grade" /><path d="M10 1V29M20 1V29M1 10H29M1 20H29" class="rd-fina" /><path d="M5 25L5 5L25 5" class="rd-termo" /><circle cx="5" cy="25" r="4.2" class="rd-bulbo" />
      {#if grande}<text x="5" y="25.5" class="rd-num">2</text><text x="5" y="5.5" class="rd-num">5</text><text x="25" y="5.5" class="rd-num">8</text>{/if}
    {:else if r === 'palindromo'}
      <rect x="1" y="1" width="28" height="28" class="rd-grade" /><path d="M10 1V29M20 1V29M1 10H29M1 20H29" class="rd-fina" /><path d="M5 25L15 15L25 5" class="rd-palindromo" />
      {#if grande}<text x="5" y="25.5" class="rd-num">3</text><text x="15" y="15.5" class="rd-num">7</text><text x="25" y="5.5" class="rd-num">3</text>{/if}
    {/if}
  </svg>
{/snippet}

<Casca sessao={s} titulo="Sudoku" errosFim={semVidas ? undefined : e?.erros} {comoJogar} {opcoes} aoEscolher={escolher} tituloExtras="Regras" resumoExtras={resumoRegras} rotuloExtras={rotuloModo} semDesfazer
  detalhesFim={e?.dicas ? [['Dicas', String(e.dicas)]] : []}>
  {#snippet antesDaEscolha()}
    <div class="segmentado ja-segmentado-largo" role="group" aria-label="Dificuldade">
      {#each DIFS as d (d.id)}
        <button type="button" aria-pressed={dificuldade === d.id} onclick={() => (dificuldade = d.id)}>{d.nome}</button>
      {/each}
    </div>
  {/snippet}
  {#snippet depoisDaEscolha()}
    <p class="ja-dica ja-sem-margem">Sem nada marcado, é o jogo normal. Cada regra marcada modifica a partida; para jogar uma regra sozinha, marque só ela.</p>
    {#if impossivel}
      <div class="aviso" data-tipo="erro" role="alert">
        <Icone nome="alert-triangle" />
        <div><p class="aviso-titulo">Essas regras não cabem juntas</p><p>{impossivel.map((r) => NOMES_REGRAS[r].nome).join(', ')}: não existe nenhum Sudoku que cumpra as três ao mesmo tempo. Desmarque uma delas.</p></div>
      </div>
    {/if}
    <div class="ja-regras-lista">
      <label class="ja-regra">
        <span class="escolha"><input type="checkbox" checked={marcadas.includes(SEM_VIDAS)} onchange={() => alternarRegra(SEM_VIDAS)} /></span>
        <span class="linha-texto"><span class="linha-titulo">Sem vidas</span><span class="linha-descricao">Modo tranquilo: os números errados e os que quebram uma regra ficam em vermelho, mas não custam vida nem travam o jogo.</span></span>
      </label>
      {#each TODAS as r (r)}
        <label class="ja-regra">
          <span class="escolha"><input type="checkbox" checked={marcadas.includes(r)} onchange={() => alternarRegra(r)} /></span>
          <span class="linha-texto"><span class="linha-titulo">{NOMES_REGRAS[r].nome}</span><span class="linha-descricao">{NOMES_REGRAS[r].descricao}</span></span>
        </label>
      {/each}
    </div>
  {/snippet}
  {#snippet faixa()}
    {#if e}
      <span class="ja-faixa-texto">{nomeDificuldade || 'Sudoku'}</span>
      {#if e.semVidas}
        <span class="ja-faixa-texto texto-2">Sem vidas</span>
      {:else}
        <span class="ja-vidas" aria-label="Vidas: {Math.max(0, VIDAS - e.erros)} de {VIDAS}">
          {#each Array(VIDAS) as _, k (k)}<span class="ja-vida" data-perdida={k >= VIDAS - e.erros || undefined}><Icone nome="heart" preenchido={k < VIDAS - e.erros} /></span>{/each}
        </span>
      {/if}
    {/if}
  {/snippet}
  {#if q && e}
    {#if q.regras.length}
      <div class="ja-sudoku-regras" role="group" aria-label="Regras extras">
        {#each q.regras as r (r)}
          <button type="button" class="ja-sudoku-regra" onclick={() => (regraAberta = r)} aria-label="Regra {NOMES_REGRAS[r].nome}: ver explicação">
            {@render desenhoRegra(r, false)}<span>{NOMES_REGRAS[r].nome}</span>
          </button>
        {/each}
      </div>
    {/if}
    <div class="ja-centro">
      <div class="ja-sudoku" role="grid" tabindex="-1" aria-label="Grade do Sudoku" data-travado={travado ? '' : undefined} data-em-dica={emDica || undefined} data-notas={modoNotas || undefined}
        onpointerdown={iniciarArrasto} onpointermove={moverArrasto} onpointerup={fimArrasto} onpointercancel={fimArrasto}>
        {#each e.grade as v, i (i)}
          {const dada = $derived(q.dadas[i] > 0)}
          {const soma = $derived(somaNaCasa.get(i))}
          <button
            type="button"
            class="ja-sudoku-casa"
            data-selecionada={selecionada === i || (varias && grupo.includes(i)) || undefined}
            data-relacionada={relacionada(i) || undefined}
            data-i={i}
            data-mesmo={(v && ativo === v && !emDica) || undefined}
            data-dada={dada || undefined}
            data-completa={completas.has(i) || undefined}
            style:--onda={completas.get(i)}
            data-erro={erradas.has(i) || undefined}
            data-dica-area={areaDica.has(i) || undefined}
            data-dica-chave={chaveDica.has(i) || undefined}
            data-dica-alvo={(passo?.colocar?.casa === i) || undefined}
            data-soma={soma !== undefined || undefined}
            data-bd={(coluna(i) % 3 === 2 && coluna(i) < 8) || undefined}
            data-bb={(linha(i) % 3 === 2 && linha(i) < 8) || undefined}
            aria-label="Linha {linha(i) + 1}, coluna {coluna(i) + 1}{v ? `, ${v}` : ', vazia'}"
            onclick={() => tocarCasa(i)}
          >
            {#if soma !== undefined}<span class="ja-sudoku-soma">{soma}</span>{/if}
            {#if passo && passo.colocar?.casa === i}
              <span class="ja-sudoku-valor ja-dica-numero">{passo.colocar.digito}</span>
            {:else if v}
              <span class="ja-sudoku-valor">{v}</span>
            {:else if passo}
              <!-- Na dica, as notas são os candidatos calculados; os que saem neste passo ficam riscados em vermelho. -->
              <span class="ja-sudoku-notas ja-dica-notas">
                {#each DIGITOS as d (d)}<span data-elim={elimDica.has(i * 10 + d) || undefined} data-marcado={marcDica.has(i * 10 + d) || undefined}>{passo.candidatos[i] & (1 << d) ? d : ''}</span>{/each}
              </span>
            {:else if e.notas[i]}
              <span class="ja-sudoku-notas">
                {#each DIGITOS as d (d)}<span data-ativa={(ativo === d && e.notas[i] & (1 << d)) || undefined}>{e.notas[i] & (1 << d) ? d : ''}</span>{/each}
              </span>
            {/if}
          </button>
        {/each}
        <svg class="ja-sudoku-sobre" viewBox="0 0 9 9" aria-hidden="true">
          {#if q.regras.includes('diagonais')}
            <path d="M0 0L9 9M9 0L0 9" class="ja-sudoku-diagonal" />
          {/if}
          {#each q.termometros ?? [] as t, k (k)}
            {const [bx, by] = $derived(centroCasa(t[0]))}
            <g class="ja-sudoku-termo">
              <circle cx={bx} cy={by} r="0.36" />
              <polyline points={t.map((c) => centroCasa(c).join(',')).join(' ')} />
            </g>
          {/each}
          {#each q.palindromos ?? [] as l, k (k)}
            <polyline class="ja-sudoku-palindromo" points={l.map((c) => centroCasa(c).join(',')).join(' ')} />
          {/each}
          {#each q.paridade ?? [] as [c, p] (c)}
            {const [x, y] = $derived(centroCasa(c))}
            {#if p === 1}<circle class="ja-sudoku-paridade" cx={x} cy={y} r="0.4" />{:else}<rect class="ja-sudoku-paridade" x={x - 0.38} y={y - 0.38} width="0.76" height="0.76" rx="0.08" />{/if}
          {/each}
          {#each linhasGaiolas as d, k (k)}<path {d} class="ja-sudoku-gaiola" />{/each}
          {#each q.pontos ?? [] as p, k (k)}
            {const [ax, ay] = $derived(centroCasa(p.a))}
            {const [bx, by] = $derived(centroCasa(p.b))}
            {const x = $derived((ax + bx) / 2)}
            {const y = $derived((ay + by) / 2)}
            {#if p.tipo === 'branco' || p.tipo === 'preto'}
              <circle class="ja-sudoku-kropki" data-tipo={p.tipo} cx={x} cy={y} r="0.13" />
            {:else}
              <g class="ja-sudoku-xv"><rect x={x - 0.16} y={y - 0.16} width="0.32" height="0.32" rx="0.06" /><text {x} y={y + 0.01}>{p.tipo.toUpperCase()}</text></g>
            {/if}
          {/each}
        </svg>
      </div>
    </div>

    {#if emDica}
      <div class="ja-dica-painel" role="region" aria-label="Dica">
        {#if dica && passo}
          {const ultimo = $derived(passoDica === dica.passos.length - 1)}
          <div class="ja-dica-topo">
            <span class="etiqueta">{dica.passos.length > 1 ? `Passo ${passoDica + 1} de ${dica.passos.length} · ` : ''}{passo.tecnica}</span>
            <button class="botao botao-terciario botao-icone" type="button" aria-label="Fechar a dica sem aplicar" onclick={fecharDica}><Icone nome="x" /></button>
          </div>
          {#if passo.resumo && (passoDica === 0 || dica.passos[passoDica - 1].tecnica !== passo.tecnica)}
            <p class="ja-dica-resumo">{passo.resumo}</p>
          {/if}
          <p class="ja-dica-frase">{passo.frase}</p>
          {#if passo.eliminadas.length}<p class="ja-dica-legenda"><span class="ja-dica-amostra" data-elim>4</span> sai · <span class="ja-dica-amostra" data-marcado>4</span> mostra o motivo</p>{/if}
          {#if dica.passos.length > 1}
            <div class="ja-dica-pontos" aria-hidden="true">{#each dica.passos as _, k (k)}<span data-atual={k === passoDica || undefined}></span>{/each}</div>
          {/if}
          <div class="ja-dica-nav">
            {#if passoDica > 0}<button class="botao" type="button" onclick={() => passoDica--}><Icone nome="chevron-left" /><span>Anterior</span></button>{/if}
            {#if !ultimo}
              <button class="botao botao-primario" type="button" onclick={() => passoDica++}><span>Próximo</span><Icone nome="chevron-right" /></button>
            {:else}
              <button class="botao" type="button" onclick={fecharDica}><span>Não aplicar</span></button>
              <button class="botao botao-primario" type="button" onclick={usarDica}><Icone nome="check" /><span>Aplicar o {dica.digito}</span></button>
            {/if}
          </div>
        {:else if dicaErro >= 0}
          <div class="ja-dica-topo"><span class="etiqueta">Número errado</span>
            <button class="botao botao-terciario botao-icone" type="button" aria-label="Fechar a dica" onclick={fecharDica}><Icone nome="x" /></button></div>
          <p class="ja-dica-frase">Este número está errado: não é o da solução. Apague antes de seguir.</p>
          <div class="ja-dica-nav">
            <button class="botao" type="button" onclick={fecharDica}><span>Deixar</span></button>
            <button class="botao botao-primario" type="button" onclick={usarDica}><Icone nome="eraser" /><span>Apagar</span></button>
          </div>
        {/if}
      </div>
    {:else}
    <div class="ja-sudoku-controles">
      <div class="ja-sudoku-acoes">
        <button class="ja-sudoku-acao" type="button" disabled={!s.podeDesfazer || !!s.terminou} onclick={() => s.desfazer()}><Icone nome="arrow-back-up" /><span>Desfazer</span></button>
        <button class="ja-sudoku-acao" type="button" disabled={!editavel && !varias} onclick={apagar}><Icone nome="eraser" /><span>Apagar</span></button>
        <button class="ja-sudoku-acao" type="button" disabled={!!s.terminou} onclick={() => (folhaNotas = true)}><Icone nome="wand" /><span>Auto notas</span></button>
        <button class="ja-sudoku-acao" type="button" disabled={!!s.terminou} onclick={pedirDica}><Icone nome="bulb" /><span>Dica</span></button>
      </div>
      <div class="segmentado ja-segmentado-largo ja-sudoku-modo" role="group" aria-label="O que o teclado faz">
        <button type="button" aria-pressed={!modoNotas} disabled={!!s.terminou} onclick={() => (modoNotas = false)}><span class="ja-sudoku-modo-numero" aria-hidden="true">5</span>Escrever</button>
        <button type="button" aria-pressed={modoNotas} disabled={!!s.terminou} onclick={() => (modoNotas = true)}><Icone nome="pencil" />Anotar</button>
      </div>
      <div class="ja-sudoku-numeros" role="group" aria-label={modoNotas ? 'Notas' : 'Números'} data-notas={modoNotas || undefined}>
        {#each DIGITOS as d, k (d)}
          <button class="ja-sudoku-num" type="button" aria-label={modoNotas ? `Nota ${d}` : `${d}, faltam ${faltam[k]}`}
            aria-pressed={ativo === d} data-travado={travado === d || undefined} data-completo={faltam[k] === 0 || undefined}
            onpointerdown={() => pressionarTecla(d)} onpointerup={soltarTecla} onpointerleave={soltarTecla} oncontextmenu={(ev) => ev.preventDefault()} onclick={() => tocarTecla(d)}>
            <span class="ja-sudoku-num-d" data-pos={d}>{d}</span>
            <span class="ja-sudoku-num-falta">{#if travado === d}<Icone nome="lock" pequeno />{:else}{faltam[k] || ''}{/if}</span>
          </button>
        {/each}
      </div>
    </div>
    {/if}
  {/if}
</Casca>

<Dialogo aberto={regraAberta !== null} titulo={regraAberta ? NOMES_REGRAS[regraAberta].nome : ''} folha aoFechar={() => (regraAberta = null)}>
  {#if regraAberta}
    <div class="ja-regra-explicacao">
      {@render desenhoRegra(regraAberta, true)}
      <p>{NOMES_REGRAS[regraAberta].descricao}</p>
      <p class="ja-dica">{EXEMPLOS[regraAberta]}</p>
    </div>
  {/if}
</Dialogo>

<Dialogo bind:aberto={folhaNotas} titulo="Preencher notas" folha>
  <p>As notas atuais das casas vazias serão trocadas. Dá para desfazer.</p>
  <div class="lista-config">
    <button class="linha-config" type="button" onclick={() => preencherNotas(true)}>
      <span class="linha-texto"><span class="linha-titulo">Só os candidatos possíveis</span><span class="linha-descricao">Pelos números da grade e pelas regras extras</span></span>
      <Icone nome="chevron-right" classe="linha-seta" />
    </button>
    <button class="linha-config" type="button" onclick={() => preencherNotas(false)}>
      <span class="linha-texto"><span class="linha-titulo">De 1 a 9 em todas</span><span class="linha-descricao">Para você ir riscando</span></span>
      <Icone nome="chevron-right" classe="linha-seta" />
    </button>
  </div>
</Dialogo>
