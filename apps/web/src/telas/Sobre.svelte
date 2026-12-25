<script lang="ts">
  import { Icone } from '@ja/ui';
  import Tela from '../lib/Tela.svelte';

  const autoria = [
    { item: 'Idealização e design', autor: 'André' },
    { item: 'Programação', autor: 'Claude Code (Anthropic), a partir das ideias, análises e testes do André' },
  ];
  const creditos = [
    { item: 'Open Design 2 (visual, github.com/AndrExAgris/OpenDesign)', autor: 'André', licenca: 'GPL-3.0' },
    { item: 'Ícones Tabler', autor: 'Paweł Kuna', licenca: 'MIT' },
    { item: 'Ícones dos jogos (game-icons.net)', autor: 'Lorc, Delapouite, Skoll, Quoting, Carl Olsen, Cathelineau, Faithtoken', licenca: 'CC BY 3.0' },
    { item: 'Fonte Inter', autor: 'Rasmus Andersson', licenca: 'OFL 1.1' },
    { item: 'Fonte Source Serif 4', autor: 'Adobe', licenca: 'OFL 1.1' },
    { item: 'Fonte JetBrains Mono', autor: 'JetBrains', licenca: 'OFL 1.1' },
    { item: 'Symbols Nerd Font', autor: 'Ryan L McIntyre', licenca: 'MIT' },
    { item: 'Gerador do Minas (portado de Mines)', autor: 'Simon Tatham', licenca: 'MIT' },
    { item: 'Baralho padrão', autor: 'AustinGabriel', licenca: 'CC0' },
    { item: 'Baralho espanhol', autor: 'Basquetteur, Germarquezm e gjenkins20', licenca: 'CC BY-SA 3.0' },
    { item: 'Peças de Mahjong', autor: 'samoheen', licenca: 'CC0' },
    { item: 'Peças de xadrez Cburnett', autor: 'Colin M.L. Burnett', licenca: 'GPLv2+' },
    { item: 'Problemas de xadrez', autor: 'Lichess (database.lichess.org)', licenca: 'CC0' },
    { item: 'Bandeiras (flag-icons)', autor: 'Panayiotis Lipiridis', licenca: 'MIT' },
    { item: 'Base de países', autor: 'mledoze/countries', licenca: 'ODbL 1.0' },
    { item: 'Mapas', autor: 'Natural Earth', licenca: 'Domínio público' },
    { item: 'Perguntas, filmes e fatos', autor: 'Colaboradores do Wikidata', licenca: 'CC0' },
    { item: 'Perguntas traduzidas', autor: 'OpenTriviaQA e Open Trivia Database', licenca: 'CC BY-SA 4.0' },
    { item: 'Palavras e dicas', autor: 'pythonprobr/palavras, AOSP e Wikcionário', licenca: 'MPL-2.0, Apache 2.0, CC BY-SA 4.0' },
    { item: 'Bibliotecas', autor: 'sql.js, jsQR, uqr e Java-WebSocket', licenca: 'MIT e Apache 2.0' },
  ];
</script>

<Tela titulo="Sobre o app" voltarPara="/mais">
  <div class="lista-config">
    <div class="linha-config"><span class="linha-texto"><span class="linha-titulo">Versão</span></span><span class="linha-valor">{__VERSAO__}</span></div>
    <div class="linha-config"><span class="linha-texto"><span class="linha-titulo">Licença</span><span class="linha-descricao">Código aberto (open source): você pode usar, estudar, mudar e redistribuir</span></span><span class="linha-valor">GPL-3.0</span></div>
    <a class="linha-config" href="https://github.com/AndrExAgris/JogosMobile" target="_blank" rel="noopener">
      <Icone nome="brand-github" />
      <span class="linha-texto"><span class="linha-titulo">Código-fonte</span><span class="linha-descricao">github.com/AndrExAgris/JogosMobile</span></span>
      <Icone nome="chevron-right" classe="linha-seta" />
    </a>
  </div>
  <section class="grupo-config">
    <h2 class="grupo-config-titulo">Quem fez</h2>
    <div class="lista-config">
      {#each autoria as c (c.item)}
        <div class="linha-config"><span class="linha-texto"><span class="linha-titulo">{c.item}</span><span class="linha-descricao">{c.autor}</span></span></div>
      {/each}
    </div>
  </section>
  <section class="grupo-config">
    <h2 class="grupo-config-titulo">Créditos</h2>
    <div class="lista-config">
      {#each creditos as c (c.item)}
        <div class="linha-config"><span class="linha-texto"><span class="linha-titulo">{c.item}</span><span class="linha-descricao">{c.autor}</span></span><span class="linha-valor">{c.licenca}</span></div>
      {/each}
    </div>
  </section>
</Tela>
