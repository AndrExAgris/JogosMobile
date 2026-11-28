// Baixa todas as perguntas do Open Trivia DB (CC BY-SA 4.0) para o cache.
// A API entrega 50 por vez e pede 5 s entre pedidos; com o token de sessão não repete.
// Uso: node tools/dados/fontes/baixar-opentdb.mjs
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pasta = join(dirname(fileURLToPath(import.meta.url)), '..', '.cache', 'fontes');
mkdirSync(pasta, { recursive: true });
const saida = join(pasta, 'opentdb.json');
const todas = existsSync(saida) ? JSON.parse(readFileSync(saida, 'utf8')) : [];
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const pedir = async (url) => (await fetch(url, { headers: { 'User-Agent': 'jogos-abertos (script de dados)' } })).json();

const { token } = await pedir('https://opentdb.com/api_token.php?command=request');
const vistas = new Set(todas.map((q) => q.question));
for (;;) {
  const r = await pedir(`https://opentdb.com/api.php?amount=50&token=${token}&encode=url3986`);
  if (r.response_code === 5) { await espera(6000); continue; } // pedido rápido demais
  if (r.response_code !== 0 || !r.results.length) {
    // 4 = o token já viu tudo; com menos de 50 restantes a API recusa, então pega o resto de 1 em 1.
    if (r.response_code === 1 || r.response_code === 4) {
      const um = await pedir(`https://opentdb.com/api.php?amount=1&token=${token}&encode=url3986`);
      if (um.response_code === 0 && um.results.length) { r.results = um.results; } else break;
    } else break;
  }
  for (const q of r.results) {
    const d = (s) => decodeURIComponent(s);
    const item = { categoria: d(q.category), tipo: q.type, dificuldade: q.difficulty, question: d(q.question), certa: d(q.correct_answer), erradas: q.incorrect_answers.map(d) };
    if (!vistas.has(item.question)) { vistas.add(item.question); todas.push(item); }
  }
  writeFileSync(saida, JSON.stringify(todas));
  process.stderr.write(`\r${todas.length} perguntas`);
  await espera(5200);
}
process.stderr.write(`\nfim: ${todas.length}\n`);
