/*
 * Mesa das paciências: arrastar cartas e fazê-las voar até o lugar novo a cada jogada (24/12/2026).
 *
 * Na tela: `data-carta` é a identidade da carta (o voo sai de onde ela estava), `data-de` é o lugar de onde
 * ela pode sair (JSON), `data-para` é um lugar que recebe cartas (JSON). Tocar continua funcionando igual.
 */
import type { Attachment } from 'svelte/attachments';
import type { Carta } from '@ja/nucleo-cartas/baralho';

const FOLGA = 8; // px até o toque virar arrasto
const TEMPO = 190;

/** Identidade da carta na mesa; sem ela (Spider salvo por versão antiga) a carta só não voa. */
export const idCarta = (c: Carta, repetidas = false) => (c.id !== undefined ? String(c.id) : repetidas ? undefined : `${c.n}-${c.v}`);

const semMovimento = () => {
  const m = document.documentElement.dataset.movimento;
  return m === 'nenhum' || m === 'reduzido';
};

interface Opcoes<De, Para> {
  /** O que faz a mesa mudar: ler o estado aqui dentro. */
  estado: () => unknown;
  podeArrastar: () => boolean;
  /** A jogada vale? (para acender os destinos) */
  aceita: (de: De, para: Para) => boolean;
  /** Soltou num lugar que aceita. */
  soltar: (de: De, para: Para) => void;
}

/** Chamar no início do componente; devolve o anexo para pôr na mesa. */
export function mesaDeCartas<De, Para>(o: Opcoes<De, Para>): Attachment<HTMLElement> {
  let mesa: HTMLElement | null = null;
  let antes = new Map<string, DOMRect>();
  let arrasto: { x: number; y: number; id: number; carta: HTMLElement; de: De; grupo: HTMLElement[]; andando: boolean; alvos: { no: HTMLElement; para: Para }[] } | null = null;
  let soltas: HTMLElement[] = [];
  let engolirClique = false;

  const cartas = () => (mesa ? [...mesa.querySelectorAll<HTMLElement>('[data-carta]')] : []);
  const limpar = (nos: HTMLElement[]) => { for (const n of nos) { n.style.transform = ''; n.style.zIndex = ''; n.style.pointerEvents = ''; delete n.dataset.arrastando; } };
  function voar(no: HTMLElement, de: DOMRect, ate: DOMRect, ordem = 0) {
    const dx = de.left - ate.left, dy = de.top - ate.top;
    if (Math.abs(dx) + Math.abs(dy) < 2) return;
    no.animate([{ transform: `translate(${dx}px, ${dy}px)`, zIndex: 60 + ordem }, { transform: 'none', zIndex: 60 + ordem }], { duration: TEMPO, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }
  function encerrar() {
    if (!arrasto) return;
    for (const a of arrasto.alvos) delete a.no.dataset.alvo;
    arrasto = null;
  }

  $effect.pre(() => {
    o.estado();
    // As que estão sendo arrastadas saem de onde o dedo as deixou.
    antes = new Map(cartas().map((n) => [n.dataset.carta!, n.getBoundingClientRect()]));
  });
  $effect(() => {
    o.estado();
    if (arrasto?.andando) limpar(arrasto.grupo);
    encerrar();
    limpar(soltas);
    soltas = [];
    if (!antes.size || semMovimento()) return;
    const nos = cartas().map((n) => [n, n.getBoundingClientRect()] as const);
    nos.forEach(([n, r], k) => { const a = antes.get(n.dataset.carta!); if (a) voar(n, a, r, k); });
  });

  return (no) => {
    mesa = no;
    const baixo = (e: PointerEvent) => {
      engolirClique = false;
      if (arrasto || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0) || !o.podeArrastar()) return;
      const carta = (e.target as Element).closest<HTMLElement>('[data-de]');
      if (!carta?.dataset.de) return;
      arrasto = { x: e.clientX, y: e.clientY, id: e.pointerId, carta, de: JSON.parse(carta.dataset.de) as De, grupo: [], andando: false, alvos: [] };
    };
    const andar = (e: PointerEvent) => {
      const a = arrasto;
      if (!a || e.pointerId !== a.id) return;
      const dx = e.clientX - a.x, dy = e.clientY - a.y;
      if (!a.andando) {
        if (Math.hypot(dx, dy) < FOLGA) return;
        a.andando = true;
        engolirClique = true;
        try { no.setPointerCapture(e.pointerId); } catch { /* sem captura, segue igual */ }
        // Na coluna, as cartas de cima vão junto.
        a.grupo = [a.carta];
        if (a.carta.classList.contains('ja-na-pilha')) for (let p = a.carta.nextElementSibling; p; p = p.nextElementSibling) a.grupo.push(p as HTMLElement);
        for (const g of a.grupo) { g.getAnimations().forEach((x) => x.cancel()); g.style.zIndex = '70'; g.style.pointerEvents = 'none'; g.dataset.arrastando = ''; }
        for (const alvo of no.querySelectorAll<HTMLElement>('[data-para]')) {
          const para = JSON.parse(alvo.dataset.para!) as Para;
          if (o.aceita(a.de, para)) { alvo.dataset.alvo = ''; a.alvos.push({ no: alvo, para }); }
        }
      }
      for (const g of a.grupo) g.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    const cima = (e: PointerEvent) => {
      const a = arrasto;
      if (!a || e.pointerId !== a.id) return;
      if (!a.andando) { encerrar(); return; }
      const c = a.carta.getBoundingClientRect();
      const fundo = no.getBoundingClientRect().bottom;
      let melhor: Para | null = null, area = 0;
      if (e.type === 'pointerup') for (const alvo of a.alvos) {
        const r = alvo.no.getBoundingClientRect();
        // Uma coluna recebe também no feltro abaixo dela.
        const baixoAlvo = alvo.no.classList.contains('ja-pilha-col') ? Math.max(fundo, r.bottom) : r.bottom;
        const x = Math.min(c.right, r.right) - Math.max(c.left, r.left), y = Math.min(c.bottom, baixoAlvo) - Math.max(c.top, r.top);
        if (x > 0 && y > 0 && x * y > area) { area = x * y; melhor = alvo.para; }
      }
      encerrar();
      if (melhor !== null) { soltas = a.grupo; o.soltar(a.de, melhor); return; }
      // Não coube: volta para o lugar.
      const de = a.grupo.map((g) => g.getBoundingClientRect());
      limpar(a.grupo);
      if (!semMovimento()) a.grupo.forEach((g, k) => voar(g, de[k], g.getBoundingClientRect(), k));
    };
    const clique = (e: MouseEvent) => {
      if (!engolirClique) return;
      engolirClique = false;
      e.stopPropagation();
      e.preventDefault();
    };
    no.addEventListener('pointerdown', baixo);
    no.addEventListener('pointermove', andar);
    no.addEventListener('pointerup', cima);
    no.addEventListener('pointercancel', cima);
    no.addEventListener('click', clique, true);
    return () => {
      mesa = null;
      arrasto = null;
      no.removeEventListener('pointerdown', baixo);
      no.removeEventListener('pointermove', andar);
      no.removeEventListener('pointerup', cima);
      no.removeEventListener('pointercancel', cima);
      no.removeEventListener('click', clique, true);
    };
  };
}

/** Repete `passo` até ele devolver false: o final automático, carta por carta. */
export function emPassos(passo: () => boolean): () => void {
  const t = setInterval(() => { if (!passo()) clearInterval(t); }, semMovimento() ? 20 : 85);
  return () => clearInterval(t);
}
