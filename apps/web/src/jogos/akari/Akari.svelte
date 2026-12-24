<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { LIVRE, PAREDE, analisar, type QuebraAkari } from '@ja/nucleo-grade/akari';
  import Status from '../../lib/jogo/Status.svelte';
  import Casca from '../../lib/jogo/Casca.svelte';
  import CampoPersonalizado from '../../lib/jogo/CampoPersonalizado.svelte';
  import { Personalizado } from '../../lib/jogo/personalizado.svelte.ts';
  import { DicaPedida, proximaDica } from '../../lib/jogo/dicaCasas.svelte.ts';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { gerarNoFundo } from '../../lib/jogo/gerar.ts';
  import { gestosGrade } from '../../lib/jogo/gestos.ts';

  interface Estado { lampadas: number[]; marcas: number[] }
  type Quebra = QuebraAkari & { solucao?: number[] };
  // Vale qualquer solução que cumpra as regras, não só a do gerador.
  const s = new Sessao<Quebra, Estado>('akari', { venceu: (q, e) => analisar(q, new Set(e.lampadas)).resolvido });
  const TAMANHOS = [{ id: '7', titulo: 'Fácil', descricao: '7 × 7' }, { id: '10', titulo: 'Médio', descricao: '10 × 10' }, { id: '14', titulo: 'Difícil', descricao: '14 × 14' }];
  const pers = new Personalizado('akari', 5, 14, 10);
  const COMO = [
    'Ponha lâmpadas nas casas brancas até iluminar todas. Uma lâmpada ilumina a linha e a coluna até bater numa parede.',
    'Duas lâmpadas não podem se iluminar. Um número numa parede diz quantas lâmpadas encostam nela (em cima, embaixo e dos lados).',
    'Toque numa casa para pôr uma lâmpada; toque de novo para marcar que ali não tem lâmpada; mais uma vez para limpar. Segure numa casa para marcar direto (ou tirar a marca) e, sem soltar, arraste para marcar as casas por onde o dedo passar.',
    'Travou? A dica marca uma casa e diz o que fazer nela.',
  ];

  const lampadas = $derived(new Set(s.estado?.lampadas ?? []));
  const marcas = $derived(new Set(s.estado?.marcas ?? []));
  const podeMarcar = (i: number) => s.quebra?.casas[i] === LIVRE;
  const analise = $derived(s.quebra ? analisar(s.quebra, lampadas, marcas) : null);

  function escolher(op: string) {
    const n = pers.tamanho(Number(op));
    const id = String(n);
    void s.comecar(id, `${n} × ${n}`, async () => {
      const q = await gerarNoFundo<QuebraAkari & { solucao: number[] }>('akari', () => [n, n, sementeNova()]);
      return { quebra: { largura: q.largura, altura: q.altura, casas: q.casas, solucao: q.solucao }, estado: { lampadas: [], marcas: [] } };
    });
  }

  function tocar(i: number) {
    if (!s.quebra || !s.estado || s.terminou || s.quebra.casas[i] !== LIVRE) return;
    const l = new Set(lampadas), m = new Set(marcas);
    if (l.has(i)) { l.delete(i); m.add(i); }
    else if (m.has(i)) m.delete(i);
    else l.add(i);
    s.mudar({ lampadas: [...l], marcas: [...m] });
  }

  /** Segurar marca a casa (ou tira a marca); arrastando depois, faz o mesmo nas casas por onde o dedo passa. */
  function segurarCasa(i: number): 'marcar' | 'limpar' | null {
    if (!s.quebra || !s.estado || s.terminou || lampadas.has(i) || !podeMarcar(i)) return null;
    const modo = marcas.has(i) ? 'limpar' : 'marcar';
    marcarCasa(i, modo, true);
    return modo;
  }
  function marcarCasa(i: number, modo: 'marcar' | 'limpar', guardar = false) {
    if (!s.estado || s.terminou || lampadas.has(i) || !podeMarcar(i) || marcas.has(i) === (modo === 'marcar')) return;
    const m = modo === 'marcar' ? [...marcas, i] : [...marcas].filter((x) => x !== i);
    s.mudar({ ...s.estado, marcas: m }, guardar);
  }

  // A solução vem do gerador; partidas guardadas antes da versão 0.35 não a têm e ficam sem o botão.
  const dica = new DicaPedida(() => s.estado);
  function pedirDica() {
    const q = s.quebra;
    if (!q?.solucao || !s.estado || s.terminou) return;
    // Casas que ainda poderiam iluminar esta: quanto menos, mais fácil de deduzir.
    const opcoes = (c: number) => {
      let n = 0;
      for (const passo of [1, -1, q.largura, -q.largura]) for (let i = c + passo; i >= 0 && i < q.casas.length && q.casas[i] === LIVRE && (Math.abs(passo) > 1 || Math.floor(i / q.largura) === Math.floor(c / q.largura)); i += passo) if (!marcas.has(i) && !analise?.iluminadas.has(i)) n++;
      return n;
    };
    const d = proximaDica(q.solucao, lampadas, marcas, opcoes);
    if (d) dica.mostrar(d.casa, d.tipo === 'tirar' ? 'Esta lâmpada não fica aqui.' : d.tipo === 'desmarcar' ? 'Esta casa está marcada, mas tem lâmpada.' : 'Aqui vai uma lâmpada.');
  }

  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Akari" comoJogar={COMO} opcoes={TAMANHOS} aoEscolher={escolher} tituloEscolha="Nível" tituloExtras="Personalizado" resumoExtras={pers.resumo((n) => `${n} × ${n}`)}>
  {#snippet depoisDaEscolha()}<CampoPersonalizado p={pers} />{/snippet}
  {#snippet rodape()}
    {#if s.quebra?.solucao}<button class="botao" type="button" disabled={!!s.terminou} onclick={pedirDica}><Icone nome="bulb" /><span>Dica</span></button>{/if}
  {/snippet}
  {#if s.quebra && analise}
    <Status texto={dica.texto} />
    <div class="ja-centro">
      <div class="ja-grade ja-gestos" style="--ja-colunas:{s.quebra.largura}" {@attach gestosGrade({ segurar: segurarCasa, arrastar: marcarCasa })}>
        {#each s.quebra.casas as v, i (i)}
          {#if v === LIVRE}
            <button
              type="button"
              class="ja-grade-casa"
              data-acesa={analise.iluminadas.has(i) || undefined}
              aria-label={lampadas.has(i) ? 'Lâmpada' : marcas.has(i) ? 'Marcada sem lâmpada' : analise.iluminadas.has(i) ? 'Iluminada' : 'Apagada'}
              data-i={i}
              data-dica={dica.casa === i || undefined}
              onclick={() => tocar(i)}
            >
              {#if lampadas.has(i)}
                <span class={['ja-icone-primaria', analise.conflitos.has(i) && 'ja-erro-icone']}><Icone nome="bulb" /></span>
              {:else if marcas.has(i)}
                <span class="ja-marca-ponto" aria-hidden="true"></span>
              {/if}
            </button>
          {:else}
            <div class="ja-grade-casa ja-parede" data-erro={analise.paredesErradas.has(i) || undefined} data-certa={analise.paredesCertas.has(i) || undefined} role="img" aria-label={v === PAREDE ? 'Parede' : `Parede ${v}${analise.paredesErradas.has(i) ? ', impossível' : analise.paredesCertas.has(i) ? ', completa' : ''}`}>
              {v === PAREDE ? '' : v}
            </div>
          {/if}
        {/each}
      </div>
    </div>
  {/if}
</Casca>
