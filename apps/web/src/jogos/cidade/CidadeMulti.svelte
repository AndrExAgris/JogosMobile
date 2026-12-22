<script lang="ts">
  /*
   * Cidade Dorme no multiplayer (14/12/2026). Cada um vê o próprio papel (segurando para não vazar). De noite,
   * todos escolhem alguém na mesma lista, com a mesma cara, por uns 30 s: os vilões a vítima, o detetive quem
   * investigar (o resultado aparece só para ele), o anjo quem proteger e os cidadãos de quem desconfiam.
   * Só o host avança as fases, segurando o botão, e o celular dele narra (em voz, quando o aparelho tem
   * voz em português; sempre em texto grande). Três temas visuais: Assassino, Lobisomem e Bruxa.
   */
  import { untrack } from 'svelte';
  import { Icone } from '@ja/ui';
  import { NOMES_TEMA, alvosNoite, vivosDe, type AcaoCidade, type EstadoCidade, type PapelCidade, type VisaoCidade } from '@ja/multi/jogos';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';
  import Segurar from './Segurar.svelte';

  let { visao: v, assento, agir, nomes, terminou }: PropsTabuleiro<EstadoCidade, VisaoCidade, AcaoCidade> = $props();

  const t = $derived(NOMES_TEMA[v.tema]);
  const souHost = $derived(assento === v.condutor);
  const vivo = $derived(assento >= 0 && v.vivos[assento] && !v.saiu.includes(assento));
  const nome = (j: number) => (j === assento ? 'Você' : nomes[j] ?? `Jogador ${j + 1}`);
  const nomeNarrado = (j: number) => nomes[j] ?? `Jogador ${j + 1}`;
  const papelNome = (p: PapelCidade | null) => (p ? t.papeis[p][0] : '');
  const ICONE_PAPEL: Record<string, Record<PapelCidade, string>> = {
    assassino: { vilao: 'sword', detetive: 'search', anjo: 'shield', cidadao: 'user' },
    lobisomem: { vilao: 'paw', detetive: 'eye', anjo: 'shield', cidadao: 'user' },
    bruxa: { vilao: 'wand', detetive: 'search', anjo: 'flask', cidadao: 'user' },
  };
  const icone = (p: PapelCidade) => ICONE_PAPEL[v.tema][p];
  const vivos = $derived(vivosDe(v));

  // Papel escondido até segurar (ninguém do lado vê sem querer).
  let vendoPapel = $state(false);

  // Relógio local de cada fase: começa quando a fase chega a este aparelho.
  let restante = $state(0);
  let relogio: ReturnType<typeof setInterval> | undefined;
  $effect(() => {
    const chave = `${v.fase}:${v.noite}`;
    void chave;
    untrack(() => {
      clearInterval(relogio);
      const s = v.fase === 'noite' ? 30 : v.fase === 'dia' ? v.minutos * 60 : 0;
      restante = s;
      if (s) relogio = setInterval(() => { restante = Math.max(0, restante - 1); if (restante === 0) { clearInterval(relogio); if (navigator.vibrate) navigator.vibrate([60, 60, 60]); } }, 1000);
    });
    return () => clearInterval(relogio);
  });
  const relogioTexto = $derived(`${Math.floor(restante / 60)}:${String(restante % 60).padStart(2, '0')}`);

  // Narração: o texto do momento, falado no celular do host.
  const narracao = $derived.by(() => {
    if (v.fase === 'papeis') return `Cada um olha o seu papel sem mostrar a ninguém. Quando todos tiverem visto, a ${t.cidade} vai dormir.`;
    if (v.fase === 'noite') return `A ${t.cidade} dorme. Todos pegam o celular e escolhem alguém. Ninguém fala nada.`;
    if (v.fase === 'amanhecer' && v.ultimaNoite) {
      const n = v.ultimaNoite;
      const partes = [`A ${t.cidade} acorda.`];
      if (n.morto !== null) partes.push(`${nomeNarrado(n.morto)} foi encontrado morto esta manhã.${v.revelar ? ` Era ${papelNome(v.papeis[n.morto]).toLowerCase()}.` : ''}`);
      else if (n.salvo) partes.push(`Houve um ataque esta noite, mas a vítima foi salva. Ninguém morreu.`);
      else partes.push('Ninguém morreu esta noite.');
      if (n.investigou) partes.push(`O ${t.papeis.detetive[0].toLowerCase()} fez a investigação dele.`);
      return partes.join(' ');
    }
    if (v.fase === 'dia') return `Hora de discutir: quem são ${t.viloes.toLowerCase()}? Vocês têm ${v.minutos} minutos.`;
    if (v.fase === 'votacao') return 'Votação: cada um vota no celular em quem deve sair, ou em ninguém.';
    if (v.fase === 'veredito' && v.ultimoDia) {
      const e = v.ultimoDia.eliminado;
      return e === null ? 'Empate na votação: ninguém sai hoje.' : `A ${t.cidade} decidiu: ${nomeNarrado(e)} sai do jogo.${v.revelar ? ` Era ${papelNome(v.papeis[e]).toLowerCase()}.` : ''}`;
    }
    if (v.fase === 'fim') return v.vencedor === 'viloes' ? `Fim de jogo. ${t.viloes} venceram!` : `Fim de jogo. A ${t.cidade} venceu! ${t.viloes} foram descobertos.`;
    return '';
  });
  const temVoz = typeof window !== 'undefined' && 'speechSynthesis' in window;
  let voz = $state(true);
  $effect(() => {
    const texto = narracao;
    if (!souHost || !voz || !temVoz || !texto) return;
    untrack(() => {
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(texto);
        u.lang = 'pt-BR';
        const pt = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith('pt'));
        if (pt) u.voice = pt;
        speechSynthesis.speak(u);
      } catch { /* sem voz no aparelho: fica o texto */ }
    });
  });

  // Ações.
  const alvos = $derived(vivo && v.fase === 'noite' ? alvosNoite({ ...v, papeis: v.papeis.map((p) => p ?? 'cidadao'), protegidoAntes: v.protegidoAntes }, assento, v.meuPapel) : []);
  const tituloNoite = $derived(v.meuPapel === 'vilao' ? 'Escolha a vítima' : v.meuPapel === 'detetive' ? 'Escolha quem investigar' : v.meuPapel === 'anjo' ? 'Escolha quem proteger' : 'De quem você desconfia?');
  const investigacao = $derived(v.investigacoes.find(([n]) => n === v.noite) ?? null);
  const escolhaViloes = (j: number) => v.escolhasViloes.filter((x, i) => x === j && i !== assento).length;
  const votosEm = (j: number) => (v.votos ?? []).filter((x) => x === j).length;
</script>

<div class="ja-cidade" data-tema={v.tema} data-noite={v.fase === 'noite' || undefined}>
  <div class="ja-cidade-topo">
    <span><Icone nome={v.fase === 'noite' ? 'moon' : 'sun'} />{v.fase === 'papeis' ? 'Papéis' : v.fase === 'noite' ? `Noite ${v.noite}` : v.fase === 'fim' ? 'Fim de jogo' : `Dia ${v.noite}`}</span>
    {#if restante > 0 || v.fase === 'noite' || v.fase === 'dia'}<span class="ja-cidade-relogio" data-fim={restante === 0 || undefined}><Icone nome="clock" />{restante > 0 ? relogioTexto : 'Tempo!'}</span>{/if}
  </div>

  {#if v.meuPapel && v.fase !== 'fim'}
    <button class="ja-cidade-papel" type="button" data-aberto={vendoPapel || undefined}
      onpointerdown={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); vendoPapel = true; }}
      onpointerup={() => (vendoPapel = false)} onpointercancel={() => (vendoPapel = false)} oncontextmenu={(e) => e.preventDefault()}
      onkeydown={(e) => { if (e.key === ' ' || e.key === 'Enter') vendoPapel = true; }} onkeyup={() => (vendoPapel = false)}>
      {#if vendoPapel}
        <Icone nome={icone(v.meuPapel)} />
        <strong>{papelNome(v.meuPapel)}</strong>
        {#if v.meuPapel === 'vilao'}
          {const parceiros = $derived(v.papeis.map((p, i) => (p === 'vilao' && i !== assento ? i : -1)).filter((i) => i >= 0))}
          <small>{parceiros.length ? `Seus parceiros: ${parceiros.map(nome).join(', ')}` : 'Você age sozinho.'}</small>
        {:else if v.meuPapel === 'detetive'}<small>De noite, investigue alguém.</small>
        {:else if v.meuPapel === 'anjo'}<small>De noite, proteja alguém (não o mesmo de duas noites seguidas).</small>
        {:else}<small>Descubra {t.viloes.toLowerCase()} e vote neles de dia.</small>{/if}
      {:else}
        <Icone nome="eye-off" /><span>Segure para ver o seu papel</span>{#if !vivo && assento >= 0}<small>Você está fora do jogo</small>{/if}
      {/if}
    </button>
  {/if}

  {#if souHost || v.fase === 'amanhecer' || v.fase === 'veredito' || v.fase === 'fim'}
    <div class="ja-cidade-narra" aria-live="polite">
      <p>{narracao}</p>
      {#if souHost && temVoz && v.fase !== 'fim'}<button class="botao botao-icone" type="button" aria-label={voz ? 'Desligar a voz' : 'Ligar a voz'} onclick={() => { voz = !voz; if (!voz) speechSynthesis.cancel(); }}><Icone nome={voz ? 'volume' : 'volume-off'} /></button>{/if}
    </div>
  {/if}

  {#if v.fase === 'noite'}
    {#if vivo}
      <p class="ja-cidade-titulo">{tituloNoite}</p>
      <div class="ja-cidade-lista">
        {#each alvos as j (j)}
          <button class="ja-cidade-pessoa" type="button" aria-pressed={v.minhaEscolha === j}
            disabled={v.meuPapel === 'detetive' && v.minhaEscolha !== null} onclick={() => agir({ tipo: 'escolher', em: j })}>
            <span>{nome(j)}</span>
            {#if escolhaViloes(j)}<small>{escolhaViloes(j)} {escolhaViloes(j) === 1 ? 'parceiro' : 'parceiros'}</small>{/if}
            {#if v.minhaEscolha === j}<Icone nome="check" />{/if}
          </button>
        {/each}
      </div>
      {#if investigacao}
        <div class="aviso" data-tipo={investigacao[2] ? 'erro' : 'sucesso'} role="status">
          <Icone nome={investigacao[2] ? icone('vilao') : 'user'} />
          <div><p class="aviso-titulo">{nome(investigacao[1])} {investigacao[2] ? `é ${papelNome('vilao').toLowerCase()}!` : `não é ${papelNome('vilao').toLowerCase()}.`}</p><p>Só você vê isto. Guarde para o dia.</p></div>
        </div>
      {:else if v.minhaEscolha !== null}
        <p class="ja-dica ja-centro-texto">Escolha feita. Espere a noite acabar sem falar nada.</p>
      {/if}
      {#if v.investigacoes.length > 1}
        <p class="ja-dica ja-sem-margem">Antes: {v.investigacoes.filter(([n]) => n !== v.noite).map(([, j, mau]) => `${nome(j)} ${mau ? 'é' : 'não é'} ${papelNome('vilao').toLowerCase()}`).join('; ')}.</p>
      {/if}
    {:else}
      <p class="ja-dica ja-centro-texto">Você está fora do jogo. Fique de olhos fechados até a {t.cidade} acordar.</p>
    {/if}
    {#if souHost}
      <p class="ja-dica ja-centro-texto">{v.feitos} de {vivos.length} já escolheram.</p>
      <Segurar texto="Segure para terminar a noite" icone="sun" aoConcluir={() => agir({ tipo: 'avancar' })} />
    {/if}
  {:else if v.fase === 'votacao'}
    {#if vivo}
      <p class="ja-cidade-titulo">Quem deve sair?</p>
      <div class="ja-cidade-lista">
        {#each vivos.filter((j) => j !== assento) as j (j)}
          <button class="ja-cidade-pessoa" type="button" aria-pressed={v.meuVoto === j} onclick={() => agir({ tipo: 'votar', em: j })}><span>{nome(j)}</span>{#if v.meuVoto === j}<Icone nome="check" />{/if}</button>
        {/each}
        <button class="ja-cidade-pessoa" type="button" aria-pressed={v.meuVoto === -1} onclick={() => agir({ tipo: 'votar', em: -1 })}><span>Ninguém</span>{#if v.meuVoto === -1}<Icone nome="check" />{/if}</button>
      </div>
    {:else}
      <p class="ja-dica ja-centro-texto">Você está fora do jogo e não vota.</p>
    {/if}
    {#if souHost}
      <p class="ja-dica ja-centro-texto">{v.feitos} de {vivos.length} já votaram.</p>
      <Segurar texto="Segure para encerrar a votação" icone="check" aoConcluir={() => agir({ tipo: 'avancar' })} />
    {/if}
  {:else}
    {#if v.fase === 'veredito' && v.votos}
      <div class="ja-cidade-lista">
        {#each vivosDe({ ...v, vivos: v.vivos.map((x, i) => x || i === v.ultimoDia?.eliminado) }) as j (j)}
          <div class="ja-cidade-pessoa" data-fora={j === v.ultimoDia?.eliminado || undefined}><span>{nome(j)}</span><small>{votosEm(j)} {votosEm(j) === 1 ? 'voto' : 'votos'}</small></div>
        {/each}
      </div>
    {/if}
    {#if v.fase === 'dia' || v.fase === 'amanhecer' || v.fase === 'fim'}
      <div class="ja-cidade-lista">
        {#each Array.from({ length: v.n }, (_, i) => i) as j (j)}
          {const fora = $derived(!v.vivos[j] || v.saiu.includes(j))}
          <div class="ja-cidade-pessoa" data-fora={fora || undefined} data-vilao={(v.fase === 'fim' && v.papeis[j] === 'vilao') || undefined}>
            <span>{nome(j)}</span>
            {#if v.papeis[j] && (fora || v.fase === 'fim')}<small><Icone nome={icone(v.papeis[j]!)} pequeno />{papelNome(v.papeis[j])}</small>{/if}
            {#if fora}<Icone nome="skull" />{/if}
          </div>
        {/each}
      </div>
    {/if}
    {#if souHost && !terminou && v.fase !== 'fim'}
      {#if v.fase === 'papeis'}<Segurar texto="Segure para a {t.cidade} dormir" icone="moon" aoConcluir={() => agir({ tipo: 'avancar' })} />
      {:else if v.fase === 'amanhecer'}<Segurar texto={v.vencedor ? 'Segure para ver o resultado' : 'Segure para começar o dia'} icone="sun" aoConcluir={() => agir({ tipo: 'avancar' })} />
      {:else if v.fase === 'dia'}<Segurar texto="Segure para abrir a votação" icone="users" aoConcluir={() => agir({ tipo: 'avancar' })} />
      {:else if v.fase === 'veredito'}<Segurar texto={v.vencedor ? 'Segure para ver o resultado' : `Segure para a ${t.cidade} dormir`} icone="moon" aoConcluir={() => agir({ tipo: 'avancar' })} />{/if}
    {:else if !souHost && v.fase !== 'fim'}
      <p class="ja-dica ja-centro-texto">{nome(v.condutor)} conduz o jogo e passa para a próxima fase.</p>
    {/if}
  {/if}
</div>
