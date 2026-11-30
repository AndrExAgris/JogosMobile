<script lang="ts">
  /*
   * Campo escondido que recebe as letras do teclado do sistema, para jogos de grade de letras (como
   * as Palavras Cruzadas). O teclado do Android quase nunca manda keydown com a letra (vem 229),
   * então as letras são lidas pela diferença do valor do campo: ele sempre volta a ter um texto-base,
   * e o que passar dele é letra digitada; o que faltar é apagar. Acentos e cedilha viram a letra sem
   * marca. Tocar nos botões do jogo não tira o foco, então o teclado não fecha a cada letra.
   * Sugestões e correção desligadas (autocorrect/autocomplete/spellcheck: o Chrome do Android pede ao
   * teclado para não sugerir). Enter vira 'enter'.
   */
  interface Props {
    /** Letra (a-z), 'apagar' ou 'enter'. */
    aoTecla: (t: string) => void;
    rotulo: string;
  }
  let { aoTecla, rotulo }: Props = $props();
  const BASE = '  ';
  let campo = $state<HTMLInputElement>();

  function repor() {
    if (!campo) return;
    campo.value = BASE;
    campo.setSelectionRange(BASE.length, BASE.length);
  }
  function aoEntrar() {
    if (!campo) return;
    const v = campo.value;
    if (v.length < BASE.length) aoTecla('apagar');
    else {
      const novo = v.startsWith(BASE) ? v.slice(BASE.length) : v.trim();
      for (const ch of novo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()) if (/^[a-z]$/.test(ch)) aoTecla(ch);
    }
    repor();
  }
  function aoTeclaFisica(ev: KeyboardEvent) {
    if (ev.key === 'Enter' || ev.keyCode === 13) { ev.preventDefault(); aoTecla('enter'); return; }
    // Apagar com o campo já na base (alguns teclados não mudam o valor).
    if (ev.key === 'Backspace' && campo?.value === BASE) { ev.preventDefault(); aoTecla('apagar'); }
  }

  /** Abre (ou reabre) o teclado do sistema. Tem que ser chamado dentro de um toque. */
  export function abrir() {
    if (!campo) return;
    // Já em foco mas com o teclado fechado (fechou pelo voltar): só focar de novo não reabre.
    if (document.activeElement === campo && !document.documentElement.hasAttribute('data-teclado')) campo.blur();
    campo.focus({ preventScroll: true });
    repor();
  }
  export function focado() { return document.activeElement === campo; }
  /**
   * Encerra a palavra no teclado (ao passar para outra): mexer no cursor por fora faz o teclado
   * fechar a composição e esquecer o que vinha sugerindo.
   */
  export function encerrar() {
    if (!campo || document.activeElement !== campo) return;
    campo.value = '';
    campo.setSelectionRange(0, 0);
    requestAnimationFrame(repor);
  }
  function antesDeEntrar(ev: InputEvent) {
    if (ev.inputType === 'insertLineBreak' || ev.inputType === 'insertParagraph') { ev.preventDefault(); aoTecla('enter'); }
  }
  /** No pointerdown de um botão do jogo: não deixa o toque tirar o foco do campo. */
  export function manterFoco(ev: PointerEvent) { if (document.activeElement === campo) ev.preventDefault(); }
</script>

<input bind:this={campo} class="ja-entrada-oculta" type="text" value={BASE} aria-label={rotulo}
  autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="next" inputmode="text"
  data-gramm="false" oninput={aoEntrar} onbeforeinput={antesDeEntrar} onkeydown={aoTeclaFisica} onfocus={repor} />
