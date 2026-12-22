import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const versao = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version as string;

/*
 * O Open Design (repositório AndrExAgris/OpenDesign, cópia instalada em packages/ui/open-design,
 * ver OPEN-DESIGN.md lá dentro) é carregado como o README dele manda: <link> e <script> no
 * <head>, sem passar pelo bundler. Este plugin serve a pasta no
 * desenvolvimento e copia os arquivos para /open-design/ no build.
 */
const pastaOD = fileURLToPath(new URL('../../packages/ui/open-design', import.meta.url));
const tipos: Record<string, string> = {
  '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.txt': 'text/plain', '.md': 'text/markdown', '.json': 'application/json',
};
function listar(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? listar(p) : [p];
  });
}
function openDesign(): Plugin {
  return {
    name: 'ja-open-design',
    configureServer(server) {
      server.middlewares.use('/open-design', (req, res, next) => {
        const caminho = join(pastaOD, decodeURIComponent((req.url ?? '/').split('?')[0]));
        if (!caminho.startsWith(pastaOD)) return next();
        try {
          const dados = readFileSync(caminho);
          res.setHeader('Content-Type', tipos[extname(caminho)] ?? 'application/octet-stream');
          res.end(dados);
        } catch {
          next();
        }
      });
    },
    generateBundle() {
      for (const arquivo of listar(pastaOD)) {
        this.emitFile({
          type: 'asset',
          fileName: `open-design/${relative(pastaOD, arquivo)}`,
          source: readFileSync(arquivo),
        });
      }
    },
  };
}

/*
 * Regras de cada jogo para a busca (módulo virtual `virtual:regras`, carregado só quando a busca é
 * usada): lê o registro, abre o arquivo de cada jogo e junta os textos do "Como jogar" (`const COMO`
 * ou `const comoJogar`). Fica sempre em dia com o código, sem arquivo gerado no repositório.
 */
function textosComo(fonte: string): string[] {
  const m = /const (?:COMO|comoJogar)\s*=/.exec(fonte);
  if (!m) return [];
  let i = fonte.indexOf('[', m.index);
  if (i < 0) return [];
  const textos: string[] = [];
  let prof = 0;
  for (; i < fonte.length; i++) {
    const c = fonte[i];
    if (c === '[') prof++;
    else if (c === ']') { if (--prof === 0) break; }
    else if (c === "'" || c === '"' || c === '`') {
      let t = '';
      for (i++; i < fonte.length && fonte[i] !== c; i++) t += fonte[i] === '\\' ? fonte[++i] : fonte[i];
      if (t.length > 3) textos.push(t.replace(/\$\{[^}]*\}/g, ' '));
    }
  }
  return textos;
}
function regras(): Plugin {
  const id = 'virtual:regras';
  const pastaJogos = fileURLToPath(new URL('./src/jogos/', import.meta.url));
  return {
    name: 'ja-regras',
    resolveId: (x) => (x === id ? '\0' + id : null),
    load(x) {
      if (x !== '\0' + id) return null;
      const registro = readFileSync(join(pastaJogos, 'registro.ts'), 'utf8');
      const mapa: Record<string, string> = {};
      for (const [, jogo, arq] of registro.matchAll(/j\('([^']+)'[^\n]*?import\('\.\/([^']+)'\)/g)) {
        let fonte = readFileSync(join(pastaJogos, arq), 'utf8');
        // Telas que só repassam para outra (Cifra de César → Criptograma).
        const repassa = /import \w+ from '\.\/(\w+\.svelte)'/.exec(fonte);
        if (!textosComo(fonte).length && repassa) fonte = readFileSync(join(pastaJogos, arq, '..', repassa[1]), 'utf8');
        this.addWatchFile(join(pastaJogos, arq));
        mapa[jogo] = textosComo(fonte).join(' ');
      }
      return `export default ${JSON.stringify(mapa)};`;
    },
  };
}

export default defineConfig({
  base: './',
  define: {
    __VERSAO__: JSON.stringify(versao),
  },
  plugins: [
    openDesign(),
    regras(),
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icones/*.png'],
      manifest: {
        id: './',
        name: 'Minijogos',
        short_name: 'Minijogos',
        description: 'Minijogos clássicos em português, para jogar sozinho ou a dois, sem internet.',
        lang: 'pt-BR',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#181a1d',
        theme_color: '#181a1d',
        icons: [
          { src: 'icones/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icones/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icones/icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Tudo em cache: o app tem que abrir sem internet.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,webmanifest,json,txt,wasm,sqlite}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // O banco de perguntas (SQLite) pode chegar a algumas dezenas de MB.
        maximumFileSizeToCacheInBytes: 60 * 1024 * 1024,
      },
    }),
  ],
  build: {
    target: 'es2020',
    // Os pedaços grandes são dados carregados só quando o jogo abre (contornos dos países, dicionário das
    // Cruzadas, países): ficam abaixo de 1 MB e não pesam na abertura do app.
    chunkSizeWarningLimit: 1000,
  },
  worker: {
    format: 'es',
  },
});
