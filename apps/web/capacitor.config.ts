import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.andrexagris.jogosabertos',
  appName: 'Minijogos',
  webDir: 'dist',
  android: {
    // O app é servido em https://localhost, e a sala multiplayer usa ws:// na rede local
    // (aparelhos sem certificado). Sem isto o WebView bloqueia a conexão. Trocar o esquema
    // para http mudaria a origem e perderia o progresso salvo no IndexedDB.
    allowMixedContent: true,
  },
  plugins: {
    // Teclado do sistema: a janela encolhe quando ele abre (inclusive com a tela de ponta a ponta do
    // Android 15+), para os botões presos ao pé da tela ficarem logo acima dele, nunca atrás.
    Keyboard: { resize: 'native', resizeOnFullScreen: true },
    // Margens das barras do sistema pelo CSS (env(safe-area-inset-*)), como no Capacitor 8.
    SystemBars: { insetsHandling: 'css' },
  },
};

export default config;
