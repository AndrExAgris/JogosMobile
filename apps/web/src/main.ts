import { mount } from 'svelte';
import { registerSW } from 'virtual:pwa-register';
import App from './App.svelte';
import './app.css';
import './lib/preferencias.svelte.ts';
import { ligarToqueBotoes } from './lib/sensacao.ts';
import { ligarTeclado, ligarVoltarAndroid, nativo } from './lib/plataforma.ts';

mount(App, { target: document.getElementById('app')! });

ligarVoltarAndroid();
ligarTeclado();
ligarToqueBotoes();

/*
 * No APK os arquivos já estão no aparelho; o service worker é só para o site. O navegador só procura
 * versão nova quando a página é carregada do zero, e o site instalado no celular costuma só voltar do
 * segundo plano: assim ele ficava várias versões para trás. Agora procura também ao voltar para o app
 * e a cada hora, mas nunca no meio de um jogo (a versão nova recarrega a página).
 */
if (!nativo) {
  registerSW({
    immediate: true,
    onRegisteredSW(_url, registro) {
      if (!registro) return;
      let ultima = Date.now();
      const procurar = () => {
        if (document.visibilityState !== 'visible' || location.hash.startsWith('#/jogo/') || !navigator.onLine) return;
        if (Date.now() - ultima < 60_000) return;
        ultima = Date.now();
        void registro.update().catch(() => {});
      };
      document.addEventListener('visibilitychange', procurar);
      window.addEventListener('hashchange', procurar);
      setInterval(procurar, 60 * 60_000);
    },
  });
}
