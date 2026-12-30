/*
 * Quiz: escolha a categoria e responda. Cada acerto vale
 * 1 ponto; com 3 erros o jogo acaba.
 * As perguntas vêm do banco SQLite (data/conhecimento/banco.sqlite), lido pelo app;
 * aqui ficam só as regras de sorteio, que recebem a lista pronta.
 */
import { criarAleatorio, type Aleatorio } from '@ja/contrato';

/**
 * `d`: dificuldade de 1 (muito fácil) a 5 (muito difícil). `t`: tipo (modelo do Wikidata ou tema das
 * perguntas escritas à mão), usado para variar o sorteio. `img`: bandeira ou contorno de um país (código alfa-3).
 */
export interface Pergunta { c: string; p: string; r: string; e: string[]; d?: number; t?: string; img?: { tipo: 'bandeira' | 'contorno'; pais: string } }

export const CATEGORIAS = ['Mundo', 'Artes e Entretenimento', 'Sociedade', 'Ciência e Tecnologia', 'Esporte e Lazer', 'Variedades'] as const;

/** Linha das tabelas `quiz` e `milhao` do banco SQLite. */
export interface LinhaBanco { categoria: string; tipo: string; nota: number; pergunta: string; certa: string; e1: string; e2: string; e3: string; img_tipo: string | null; img_pais: string | null }
export const daLinha = (l: LinhaBanco): Pergunta => ({
  c: l.categoria, t: l.tipo, d: l.nota, p: l.pergunta, r: l.certa, e: [l.e1, l.e2, l.e3],
  ...(l.img_tipo && l.img_pais ? { img: { tipo: l.img_tipo as 'bandeira' | 'contorno', pais: l.img_pais } } : {}),
});

/** Identifica a pergunta (as de imagem têm o mesmo texto, então entra o país). */
export const chave = (q: Pergunta) => (q.img ? `${q.p}#${q.img.pais}` : q.p);

export const quantasNaCategoria = (todas: Pergunta[], c: string) => todas.filter((q) => q.c === c).length;

/*
 * Família do tipo: tipos parecidos contam juntos no sorteio (capital, continente, moeda e língua de um
 * país são todos "países"; bandeira e contorno são "bandeiras"; os séculos e as guerras são "história").
 */
const FAMILIAS: Record<string, string> = {
  continente: 'paises', 'capital-pais': 'paises', 'cidade-estado': 'paises', moeda: 'paises', 'lingua-oficial': 'paises', 'mundo:paises': 'paises',
  'capital-estado': 'estados-do-brasil', 'estado-da-capital': 'estados-do-brasil',
  'imagem:bandeira': 'bandeiras', 'imagem:contorno': 'bandeiras', 'mundo:bandeiras': 'bandeiras', 'mundo:bandeiras-e-simbolos': 'bandeiras',
  'mundo:geografia': 'geografia-fisica', 'mundo:cidades': 'cidades', 'mundo:cidades-e-monumentos': 'cidades', 'mundo:construcoes': 'cidades',
  simbolo: 'elementos', elemento: 'elementos', 'ciencia:quimica': 'elementos',
  diretor: 'filmes', elenco: 'filmes', 'ator-filmes': 'filmes', 'ano-filme': 'filmes', 'artes:cinema': 'filmes', 'artes:atores': 'filmes', 'artes:cinema-e-tv': 'filmes',
  livro: 'literatura', 'artes:literatura': 'literatura', 'banda-pais': 'musica', album: 'musica', 'artes:musica': 'musica',
  pintura: 'pintura', 'artes:pintura': 'pintura', 'artes:pintura-e-escultura': 'pintura', 'artes:escultura': 'pintura',
  'atleta-esporte': 'atletas', 'atleta-pais': 'atletas', copa: 'copas', 'esporte:copas': 'copas',
  'variedades:marcas': 'marcas', 'variedades:marcas-e-simbolos': 'marcas', 'variedades:marcas-de-tecnologia': 'marcas',
  'variedades:comidas': 'comida', 'variedades:comida-e-bebida': 'comida',
};
/** Temas com nomes diferentes nos arquivos de tradução que são o mesmo assunto: sem isto, ele teria peso em dobro. */
const TEMAS: Record<string, string> = Object.fromEntries(Object.entries({
  filmes: ['cinema', 'atores', 'cinema-e-tv', 'personagens'],
  literatura: ['livros', 'contos', 'livros-e-desenhos', 'harry-potter', 'musica-e-livros'],
  animais: ['animais-e-plantas', 'bichos', 'biologia', 'natureza'],
  corpo: ['corpo-humano', 'corpo-e-saude', 'saude', 'psicologia'],
  espaco: ['astronomia', 'espaco-e-terra'],
  fisica: ['fisica-e-quimica'],
  invencoes: ['inventores', 'invencoes-e-construcoes', 'ciencia-e-invencoes', 'tecnologia', 'computador-e-internet', 'siglas'],
  matematica: ['numeros', 'medidas'],
  cientistas: ['pessoas-da-ciencia'],
  'geografia-fisica': ['geografia', 'fenomenos-naturais', 'terra-e-clima'],
  paises: ['capitais', 'moedas', 'geopolitica'],
  linguas: ['idiomas', 'linguas-e-palavras', 'proverbios'],
  religiao: ['religiao-e-mitologia'],
  comida: ['gastronomia', 'comidas', 'comida-e-bebida'],
  costumes: ['culturas'],
  folclore: ['folclore-regional'],
  marcas: ['marcas-e-moda', 'negocios', 'compras-e-negocios', 'dinheiro', 'economia'],
  historia: ['historia-moderna', 'historia-personagens', 'idade-media', 'idade-media-e-moderna', 'seculo-xviii-e-xix'],
  personalidades: ['celebridades'],
  olimpiadas: ['olimpiadas-e-recordes'],
  'outros-esportes': ['atletismo-e-outros', 'esporte', 'tenis', 'tenis-e-golfe', 'lutas', 'mergulho'],
  medos: ['fobias'],
  signos: ['astrologia'],
}).flatMap(([f, ts]) => ts.map((t) => [t, f])));
export function familia(t = 'outro'): string {
  if (FAMILIAS[t]) return FAMILIAS[t];
  const tema = t.includes(':') ? t.slice(t.indexOf(':') + 1) : t;
  if (/guerra|seculo-xx$/.test(tema)) return 'seculo-xx';
  return TEMAS[tema] ?? tema;
}

/**
 * Sorteia a família, depois o tipo dentro dela e por fim a pergunta. Peso da família pelo logaritmo
 * de quantas perguntas tem (as grandes, como países e filmes, não tomam conta) e do tipo pela raiz.
 * `recentes`: tipos das últimas perguntas, do mais antigo ao mais novo; tipo que saiu há pouco e a
 * família da última pergunta ficam bem menos prováveis, para não repetir o mesmo jeito de perguntar.
 */
function sortearVariado(livres: Pergunta[], a: Aleatorio, recentes: string[] = []): Pergunta | null {
  if (!livres.length) return null;
  // Tipo que já saiu 3 vezes nas últimas 12 fica fora, se houver outro.
  const conta = new Map<string, number>();
  for (const t of recentes.slice(-12)) conta.set(t, (conta.get(t) ?? 0) + 1);
  const outros = livres.filter((q) => (conta.get(q.t ?? 'outro') ?? 0) < 3);
  if (outros.length) livres = outros;
  const porFamilia = new Map<string, Map<string, Pergunta[]>>();
  for (const q of livres) {
    const t = q.t ?? 'outro', f = familia(t);
    if (!porFamilia.has(f)) porFamilia.set(f, new Map());
    const tipos = porFamilia.get(f)!;
    if (!tipos.has(t)) tipos.set(t, []);
    tipos.get(t)!.push(q);
  }
  const ultimaFamilia = recentes.length ? familia(recentes[recentes.length - 1]) : null;
  const familiasRecentes = new Set(recentes.slice(-3).map(familia));
  const vezes = new Map<string, number>();
  for (const t of recentes.slice(-8)) vezes.set(t, (vezes.get(t) ?? 0) + 1);
  const escolher = <T>(itens: T[], peso: (x: T) => number): T => {
    const pesos = itens.map(peso);
    let x = a.real() * pesos.reduce((s, p) => s + p, 0);
    let k = 0;
    while (k < itens.length - 1 && x >= pesos[k]) { x -= pesos[k]; k++; }
    return itens[k];
  };
  const total = (m: Map<string, Pergunta[]>) => [...m.values()].reduce((s, l) => s + l.length, 0);
  const [, tipos] = escolher([...porFamilia.entries()], ([f, m]) =>
    (Math.log2(total(m) + 1) + 1) * (f === ultimaFamilia ? 0.03 : familiasRecentes.has(f) ? 0.35 : 1));
  const [, lista] = escolher([...tipos.entries()], ([t, l]) => Math.sqrt(l.length) * 0.1 ** (vezes.get(t) ?? 0));
  return lista[a.inteiro(lista.length)];
}

const comOpcoes = (q: Pergunta, a: Aleatorio) => ({ ...q, opcoes: a.embaralhar([q.r, ...q.e]) });

/** Índice por chave de cada lista: montar de novo a cada sorteio pesa com 8 mil perguntas. */
const INDICES = new WeakMap<Pergunta[], Map<string, Pergunta>>();

/** Tipos das últimas perguntas já feitas (de `usadas`, em ordem) que passam no filtro. */
function tiposRecentes(todas: Pergunta[], usadas: string[], filtro: (q: Pergunta) => boolean, n = 12): string[] {
  if (!usadas.length) return [];
  let porChave = INDICES.get(todas);
  if (!porChave) INDICES.set(todas, porChave = new Map(todas.map((q) => [chave(q), q])));
  const r: string[] = [];
  for (let i = usadas.length - 1; i >= 0 && r.length < n; i--) {
    const q = porChave.get(usadas[i]);
    if (q && filtro(q)) r.unshift(q.t ?? 'outro');
  }
  return r;
}

/** Marca curta de uma pergunta (FNV-1a), para lembrar de milhares delas em pouco espaço. */
const MARCAS = new WeakMap<Pergunta, string>();
export function marcaDaPergunta(q: Pergunta): string {
  let m = MARCAS.get(q);
  if (m === undefined) {
    let h = 0x811c9dc5;
    for (const c of chave(q)) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193);
    MARCAS.set(q, m = (h >>> 0).toString(36));
  }
  return m;
}

/**
 * Tira as que já saíram em partidas anteriores (`vistas`: marcas, da mais antiga à mais nova). Se todas já
 * saíram, voltam as vistas há mais tempo (metade delas), e não as da última partida.
 */
export function semVistas(lista: Pergunta[], vistas: readonly string[]): Pergunta[] {
  if (!vistas.length) return lista;
  const ordem = new Map(vistas.map((m, i) => [m, i]));
  const novas = lista.filter((q) => !ordem.has(marcaDaPergunta(q)));
  if (novas.length || !lista.length) return novas;
  const pos = (q: Pergunta) => ordem.get(marcaDaPergunta(q))!;
  return [...lista].sort((x, y) => pos(x) - pos(y)).slice(0, Math.ceil(lista.length / 2));
}

/**
 * Sorteia uma pergunta da categoria que ainda não saiu; devolve com as opções embaralhadas.
 * Variedades, como no Quest, junta todas as categorias: as suas perguntas e as fáceis e médias
 * (nota até 3) das outras.
 */
export function sortearPergunta(todas: Pergunta[], categoria: string, usadas: string[], a: Aleatorio, vistasAntes: readonly string[] = []): (Pergunta & { opcoes: string[] }) | null {
  const vistas = new Set(usadas);
  const livre = (q: Pergunta) => !vistas.has(chave(q));
  const daCategoria = categoria === 'Variedades'
    ? (x: Pergunta) => x.c === categoria || (x.d ?? 3) <= 3
    : (x: Pergunta) => x.c === categoria;
  const recentes = tiposRecentes(todas, usadas, daCategoria);
  const q = sortearVariado(semVistas(todas.filter((x) => daCategoria(x) && livre(x)), vistasAntes), a, recentes);
  return q ? comOpcoes(q, a) : null;
}

/** Sorteia uma pergunta da dificuldade pedida (ou da mais próxima que ainda tiver perguntas livres). */
export function sortearNivel(todas: Pergunta[], dificuldade: number, usadas: string[], a: Aleatorio, vistasAntes: readonly string[] = []): (Pergunta & { opcoes: string[] }) | null {
  const vistas = new Set(usadas);
  const recentes = tiposRecentes(todas, usadas, () => true);
  for (const desvio of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
    const d = dificuldade + desvio;
    const q = sortearVariado(semVistas(todas.filter((x) => (x.d ?? 3) === d && !vistas.has(chave(x))), vistasAntes), a, recentes);
    if (q) return comOpcoes(q, a);
  }
  return null;
}


export const aleatorioDaRodada = (semente: string, rodada: number) => criarAleatorio(`${semente}:${rodada}`);
