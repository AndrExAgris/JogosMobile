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
  /*
   * Dois campos, alternados: "novoCampo" passa o foco para o outro (no mesmo toque, sem fechar o
   * teclado), e o teclado do Android esquece a composição e as sugestões do campo anterior.
   */
  let campos = $state<HTMLInputElement[]>([]);
  let ativo = $state(0);
  const campo = $derived(campos[ativo]);

  function repor(alvo: HTMLInputElement | undefined = campo) {
    if (!alvo) return;
    alvo.value = BASE;
    alvo.setSelectionRange(BASE.length, BASE.length);
  }
  function aoEntrar(ev: Event) {
    const alvo = ev.currentTarget as HTMLInputElement;
    if (alvo !== campo) { repor(alvo); return; }
    const v = alvo.value;
    if (v.length < BASE.length) aoTecla('apagar');
    else {
      const novo = v.startsWith(BASE) ? v.slice(BASE.length) : v.trim();
      for (const ch of novo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()) if (/^[a-z]$/.test(ch)) aoTecla(ch);
    }
    repor(alvo);
  }
  function aoTeclaFisica(ev: KeyboardEvent) {
    if (ev.key === 'Enter' || ev.keyCode === 13) { ev.preventDefault(); aoTecla('enter'); return; }
    // Apagar com o campo já na base (alguns teclados não mudam o valor).
    if (ev.key === 'Backspace' && (ev.currentTarget as HTMLInputElement).value === BASE) { ev.preventDefault(); aoTecla('apagar'); }
  }

  /** Abre (ou reabre) o teclado do sistema. Tem que ser chamado dentro de um toque. */
  export function abrir() {
    if (!campo) return;
    // Já em foco mas com o teclado fechado (fechou pelo voltar): só focar de novo não reabre.
    if (document.activeElement === campo && !document.documentElement.hasAttribute('data-teclado')) campo.blur();
    campo.focus({ preventScroll: true });
    repor();
  }
  export function focado() { return campos.includes(document.activeElement as HTMLInputElement); }
  /** Toque numa casa nova: entrada nova, sem a composição da anterior. Tem que ser chamado dentro de um toque. */
  export function novoCampo() {
    const tinhaFoco = focado();
    const antigo = campos[ativo];
    ativo = 1 - ativo;
    const novo = campos[ativo];
    if (!novo) return;
    novo.value = BASE;
    novo.focus({ preventScroll: true });
    novo.setSelectionRange(BASE.length, BASE.length);
    if (antigo) antigo.value = BASE;
    if (!tinhaFoco) abrir();
  }
  /**
   * Encerra a palavra no teclado (ao passar para outra): mexer no cursor por fora faz o teclado
   * fechar a composição e esquecer o que vinha sugerindo.
   */
  export function encerrar() {
    if (!campo || !focado()) return;
    campo.value = '';
    campo.setSelectionRange(0, 0);
    requestAnimationFrame(() => repor());
  }
  function antesDeEntrar(ev: InputEvent) {
    if (ev.inputType === 'insertLineBreak' || ev.inputType === 'insertParagraph') { ev.preventDefault(); aoTecla('enter'); }
  }
  /** No pointerdown de um botão do jogo: não deixa o toque tirar o foco do campo. */
  export function manterFoco(ev: PointerEvent) { if (focado()) ev.preventDefault(); }
</script>

{#each [0, 1] as n (n)}
<input bind:this={campos[n]} tabindex={n === ativo ? 0 : -1} class="ja-entrada-oculta" type="text" value={BASE} aria-label={rotulo}
  autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="next" inputmode="text"
  data-gramm="false" oninput={aoEntrar} onbeforeinput={antesDeEntrar} onkeydown={aoTeclaFisica} onfocus={(ev) => repor(ev.currentTarget)} />
{/each}
