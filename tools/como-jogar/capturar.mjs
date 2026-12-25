// Imagens de exemplo do "Como jogar" (apps/web/src/assets/como-jogar/<id>.webp).
// Abre cada jogo no site de pré-visualização, escolhe o Difícil (quando há), começa e fotografa a área
// do tabuleiro; depois reduz para 360 px de largura em WebP.
// Precisa de playwright-core e do Chromium do Playwright (não ficam no projeto) e do sharp (dependência de tools/icones).
//   pnpm --filter @ja/web build && pnpm --filter @ja/web preview   (em outro terminal)
//   node tools/como-jogar/capturar.mjs [ids...]            (sem ids: todos os do catálogo)
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const sharp = require('../icones/node_modules/sharp');
const RAIZ = new URL('../../', import.meta.url);
const SAIDA = new URL('apps/web/src/assets/como-jogar/', RAIZ);
// Jogos sem tabuleiro para mostrar (ficam com o ícone): de grupo e de digitar.
const SEM_IMAGEM = new Set(['impostor', 'mimica', 'quem', 'stop']);
const ESPERA = { rush: 12000 };
// Jogos que só mostram o tabuleiro depois de jogar um pouco.
const PASSOS = {
  'pais-pistas': async (p) => {
    for (const nome of ['Brasil', 'Japão', 'Egito']) {
      await p.locator('.ja-campo-pais input').fill(nome);
      await p.locator('.ja-sugestao').first().click();
      await p.waitForTimeout(400);
    }
    await p.locator('.ja-campo-pais input').blur();
  },
  filme: async (p) => { for (let k = 0; k < 2; k++) await p.getByRole('button', { name: 'Pista', exact: true }).click(); },
};
let ids = process.argv.slice(2);
if (!ids.length) ids = [...readFileSync(new URL('apps/web/src/jogos/registro.ts', RAIZ), 'utf8').matchAll(/j\('([a-z0-9-]+)'/g)].map((m) => m[1]).filter((id) => !SEM_IMAGEM.has(id));
mkdirSync(SAIDA, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1140/chrome-linux/chrome` });
const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
for (const id of ids) {
  const p = await ctx.newPage();
  try {
    await p.goto(`${process.env.SITE ?? 'http://localhost:4173/'}#/jogo/${id}`);
    await p.waitForTimeout(1500);
    for (const nome of ['Contra o computador', 'Sozinho', 'Difícil']) {
      const d = p.getByRole('button', { name: nome, exact: true });
      if (await d.count()) { await d.first().click(); await p.waitForTimeout(200); }
    }
    const jogar = p.locator('.ja-botao-jogar');
    if (await jogar.count()) await jogar.first().click();
    await p.waitForTimeout(ESPERA[id] ?? 2500);
    await PASSOS[id]?.(p);
    const png = await p.screenshot({ clip: { x: 0, y: 56, width: 412, height: 520 } });
    await sharp(png).resize({ width: 360 }).webp({ quality: 62, effort: 6 }).toFile(new URL(`${id}.webp`, SAIDA).pathname);
    console.log('ok', id);
  } catch (e) { console.log('falha', id, e.message.slice(0, 120)); }
  await p.close();
}
await b.close();
