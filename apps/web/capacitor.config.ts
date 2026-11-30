import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.andrexagris.jogosabertos',
  appName: 'Jogos Abertos',
  webDir: 'dist',
  android: {
    // Tudo vem do próprio APK; nada de conteúdo misto.
    allowMixedContent: false,
  },
  plugins: {
    // Teclado do sistema: a janela encolhe quando ele abre (inclusive com a tela de ponta a ponta do
    // Android 15+), para os botões presos ao pé da tela ficarem logo acima dele, nunca atrás.
    Keyboard: { resize: 'native', resizeOnFullScreen: true },
  },
};

export default config;
