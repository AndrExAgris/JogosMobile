/** Marcas de um palpite contra a resposta (Termo e Código da Cor). */
export type Marca = 'certa' | 'lugar' | 'nao';

/** Posição por posição; caractere repetido só ganha marca enquanto sobrar na resposta. */
export function marcar(palpite: string, resposta: string): Marca[] {
  const marcas: Marca[] = Array(resposta.length).fill('nao');
  const sobra: Record<string, number> = {};
  for (let i = 0; i < resposta.length; i++) {
    if (palpite[i] === resposta[i]) marcas[i] = 'certa';
    else sobra[resposta[i]] = (sobra[resposta[i]] ?? 0) + 1;
  }
  for (let i = 0; i < resposta.length; i++) {
    if (marcas[i] === 'certa') continue;
    if (sobra[palpite[i]]) { marcas[i] = 'lugar'; sobra[palpite[i]]--; }
  }
  return marcas;
}

/** Melhor marca já vista para cada caractere (para pintar o teclado). */
export function melhoresMarcas(palpites: string[], resposta: string): Record<string, Marca> {
  const r: Record<string, Marca> = {};
  const ordem = { nao: 0, lugar: 1, certa: 2 };
  for (const p of palpites) marcar(p, resposta).forEach((m, i) => {
    if (!r[p[i]] || ordem[m] > ordem[r[p[i]]]) r[p[i]] = m;
  });
  return r;
}
