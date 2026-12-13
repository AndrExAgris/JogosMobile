// Monta data/grupo/escalas.json (Termômetro e Dois Eixos) a partir de tools/dados/escalas/*.txt.
import { readFileSync, writeFileSync } from 'node:fs';
const ler = (f) => readFileSync(new URL(`./escalas/${f}`, import.meta.url), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const pares = ler('termometro.txt').filter((l) => !l.startsWith('@')).map((l) => l.split('|'));
for (const p of pares) if (p.length !== 2) throw new Error(`Par inválido: ${p.join('|')}`);
const dominios = [];
for (const l of ler('eixos.txt')) {
  if (l.startsWith('@')) { const [id, nome] = l.slice(1).trim().split('|'); dominios.push({ id, nome, eixos: [] }); continue; }
  const [tag, menor, maior] = l.split('|');
  if (!maior) throw new Error(`Eixo inválido: ${l}`);
  dominios.at(-1).eixos.push({ tag, menor, maior });
}
writeFileSync(new URL('../../data/grupo/escalas.json', import.meta.url), JSON.stringify({ pares, dominios }) + '\n');
console.log(`${pares.length} pares, ${dominios.length} domínios, ${dominios.reduce((t, d) => t + d.eixos.length, 0)} eixos`);
