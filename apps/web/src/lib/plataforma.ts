import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { voltar } from './rotas.svelte.ts';

export const nativo = Capacitor.isNativePlatform();

/**
 * Botão Voltar do Android: fecha diálogo aberto, senão volta uma tela, e no
 * início sai do app.
 */
export function ligarVoltarAndroid(): void {
  if (!nativo) return;
  void App.addListener('backButton', () => {
    const dialogo = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (dialogo) {
      dialogo.close();
      return;
    }
    const caminho = location.hash.replace(/^#/, '') || '/';
    if (caminho === '/') void App.exitApp();
    else voltar();
  });
}

/** Entrega um arquivo ao usuário: download no navegador, compartilhar no Android. */
export async function salvarArquivo(nome: string, conteudo: string, tipo = 'application/json'): Promise<void> {
  if (nativo) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const escrito = await Filesystem.writeFile({
      path: nome, data: conteudo, directory: Directory.Cache, encoding: Encoding.UTF8,
    });
    await Share.share({ title: nome, files: [escrito.uri], dialogTitle: 'Salvar cópia do progresso' });
    return;
  }
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Teclado do sistema. A altura útil da tela (`--altura-tela`, usada pela casca do app) acompanha a
 * área visível: quando o teclado abre, a tela encolhe e o que está preso ao pé (dica e Verificar das
 * cruzadas, campo de palpite) sobe junto, logo acima do teclado. No navegador vem do visualViewport;
 * no APK, a janela já encolhe (plugin Keyboard com resizeOnFullScreen) e o visualViewport acompanha.
 */
export function ligarTeclado(): void {
  const vv = window.visualViewport;
  const raiz = document.documentElement;
  let quadro = 0;
  const medir = () => {
    cancelAnimationFrame(quadro);
    quadro = requestAnimationFrame(() => {
      const altura = vv ? vv.height : window.innerHeight;
      raiz.style.setProperty('--altura-tela', `${Math.round(altura)}px`);
      // Teclado aberto: a área de baixo do sistema fica coberta por ele, sem margem extra.
      const aberto = window.screen.height - altura > 180 && document.activeElement instanceof HTMLInputElement;
      raiz.toggleAttribute('data-teclado', aberto);
      // Alguns navegadores rolam a página inteira para mostrar o campo; aqui a casca já cuida disso.
      if (window.scrollY) window.scrollTo(0, 0);
    });
  };
  vv?.addEventListener('resize', medir);
  window.addEventListener('resize', medir);
  document.addEventListener('focusin', medir);
  document.addEventListener('focusout', () => setTimeout(medir, 50));
  medir();
  if (nativo) {
    void import('@capacitor/keyboard').then(({ Keyboard }) => {
      void Keyboard.addListener('keyboardDidShow', medir);
      void Keyboard.addListener('keyboardDidHide', medir);
    });
  }
}
