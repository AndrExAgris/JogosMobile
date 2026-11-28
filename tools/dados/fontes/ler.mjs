// Lê as fontes em inglês já baixadas (OpenTriviaQA e Open Trivia DB) num formato só:
// { id, fonte, cat, p, r, e: [erradas], dif? }
// id estável: fonte + hash do texto da pergunta, para a tradução e a revisão não se perderem ao regerar.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pasta = join(dirname(fileURLToPath(import.meta.url)), '..', '.cache', 'fontes');
export const idDe = (fonte, p) => `${fonte}:${createHash('sha1').update(p.trim()).digest('hex').slice(0, 10)}`;

/** Texto do arquivo: UTF-8 quando é válido, senão Latin-1 (alguns arquivos do OpenTriviaQA vêm assim). */
function lerTexto(arq) {
  const buf = readFileSync(arq);
  const utf = buf.toString('utf8');
  return utf.includes('�') ? buf.toString('latin1') : utf;
}

export function lerOpenTriviaQA() {
  const dir = join(pasta, 'OpenTriviaQA', 'categories');
  if (!existsSync(dir)) throw new Error('Baixe antes: git clone https://github.com/uberspot/OpenTriviaQA tools/dados/.cache/fontes/OpenTriviaQA');
  const r = [];
  for (const cat of readdirSync(dir).sort()) {
    const blocos = lerTexto(join(dir, cat)).replace(/\r/g, '').split(/\n(?=#Q )/);
    for (const b of blocos) {
      const linhas = b.split('\n');
      const iq = linhas.findIndex((l) => l.startsWith('#Q '));
      const ic = linhas.findIndex((l) => l.startsWith('^ '));
      if (iq < 0 || ic < 0) continue;
      // A pergunta pode ocupar várias linhas até o "^".
      const p = linhas.slice(iq, ic).join(' ').replace(/^#Q\s*/, '').replace(/\s+/g, ' ').trim();
      const certa = linhas[ic].slice(2).trim();
      const opcoes = linhas.slice(ic + 1).filter((l) => /^[A-Z] /.test(l)).map((l) => l.slice(2).trim());
      if (!p || !certa || !opcoes.includes(certa)) continue;
      r.push({ id: idDe('otqa', p), fonte: 'otqa', cat, p, r: certa, e: opcoes.filter((o) => o !== certa) });
    }
  }
  return r;
}

export function lerOpenTDB() {
  const arq = join(pasta, 'opentdb.json');
  if (!existsSync(arq)) throw new Error('Baixe antes: node tools/dados/fontes/baixar-opentdb.mjs');
  return JSON.parse(readFileSync(arq, 'utf8')).map((q) => ({
    id: idDe('otdb', q.question), fonte: 'otdb', cat: q.categoria, p: q.question, r: q.certa, e: q.erradas,
    dif: q.dificuldade, tipo: q.tipo,
  }));
}
