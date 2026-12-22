# Minijogos

Este arquivo é a referência do projeto para o Claude Code. Leia inteiro antes de qualquer tarefa. O planejamento já foi feito: as decisões abaixo são fixas, salvo quando o André pedir outra coisa.

## Antes de qualquer tarefa: versão do Open Design

O projeto usa o Open Design ([AndrExAgris/OpenDesign](https://github.com/AndrExAgris/OpenDesign), clone em `../OpenDesign`) na versão gravada em `OPEN-DESIGN-VERSAO`, na raiz (hoje `2.2.0`). Regra permanente, no início de **qualquer** tarefa neste projeto, antes do que foi pedido:

1. Atualize o clone (`git -C ../OpenDesign pull --ff-only`, se houver rede) e compare `OPEN-DESIGN-VERSAO` com `../OpenDesign/VERSION` (versionamento semântico).
2. Se a do projeto for mais antiga, leia o `../OpenDesign/CHANGELOG.md` de todas as versões depois dela e atualize:
   - reinstale a cópia, na raiz do OpenDesign: `python3 ferramentas/instalar.py web ../JogosMobile/packages/ui/open-design`
   - faça o que a seção "Nos projetos" de cada versão pede, da mais antiga para a mais nova;
   - confira: `make test lint typecheck build`;
   - grave a versão nova em `OPEN-DESIGN-VERSAO`.
3. Só depois siga com a tarefa pedida, e conte na resposta que o Open Design foi atualizado (de qual para qual versão).

## O que é

**Minijogos** é uma coleção de minijogos simples e conhecidos, em português do Brasil, com regras que todo mundo já sabe (Sudoku, Minas, paciência, xadrez...) e dificuldades interessantes. Um visual único para todos, jogável sozinho ou a dois no mesmo aparelho.

O mesmo código vira duas entregas:

1. **Versão web**: o mesmo app (PWA) publicado no GitHub Pages a cada push na main. Serve para testar no navegador; o alvo é o app.
2. **App Android**: APK gerado com Capacitor, publicado nos releases do GitHub e instalado pelo **Obtainium** em dois celulares (Galaxy S20 FE e Galaxy A24). Tem que funcionar totalmente offline.

Uso pessoal, código aberto sob GPL-3.0.

## Decisões fixas

| Tema | Decisão |
| --- | --- |
| Nome | Minijogos (antes "Jogos Abertos"). Repositório no GitHub: `AndrExAgris/JogosMobile` (antes `jogos-abertos`) |
| IDs técnicos mantidos | `io.github.andrexagris.jogosabertos` (applicationId/appId: trocar quebraria a atualização pelo Obtainium), as chaves `jogos-abertos` do IndexedDB, da aparência (`data-od-chave`) e do arquivo de backup (trocar perderia o progresso salvo e os backups antigos). Não renomear |
| Pasta local | `~/code/JogosMobile` (esta pasta é a raiz do repositório) |
| Licença | GPL-3.0. Código de terceiros só se for MIT, BSD, ISC, Apache 2.0, LGPL ou GPL |
| Idioma | Só português do Brasil (interface, textos, README, mensagens de commit podem ser em português) |
| Stack | TypeScript + Vite + Svelte; PWA; monorepo com pnpm workspaces |
| UI | Design system **Open Design 2.0**, do repositório [AndrExAgris/OpenDesign](https://github.com/AndrExAgris/OpenDesign). Sem Ionic, sem outro kit de componentes |
| Android | Capacitor 8 (minSdk 24, target SDK 36). APK universal, sem divisão por ABI |
| Hospedagem | Só arquivos estáticos no GitHub Pages. O Docker (nginx, compose e alvos do Makefile) saiu em 05/12/2026 |
| Progresso | Salvo no aparelho (IndexedDB), com exportar e importar em arquivo |
| Backend | Nenhum. Versão web estática no GitHub Pages (push na main) |
| Escopo da v1 | Versão básica de todos os jogos do catálogo; ajustes vêm com o tempo |
| Jogos 2+ | No mesmo aparelho, passando a vez; computador (fácil, médio, difícil) nos que têm IA |
| Configurações por jogo | Decididas com o André durante o desenvolvimento: pergunte antes de inventar |

Nunca usar: cruzadas de jornal ou revista, quadros de filmes, imagens ou dados sem licença aberta, assets de CDN.

## Arquitetura

Cada jogo tem um núcleo de lógica pura (regras, gerador, solucionador, testes), sem interface, separado da camada visual.

```text
JogosMobile/                 (raiz do repositório)
  apps/
    web/                     Svelte + Vite (PWA) e projeto Capacitor (android/)
  packages/
    contrato/                tipos comuns dos jogos
    ui/                      componentes Svelte sobre o Open Design (+ open-design/, cópia instalada; não editar)
    nucleo-grade/            Sudoku, Minas, Lâmpadas, Tendas, Pontes...
    nucleo-cartas/           baralho, paciências, Blackjack
    nucleo-dados/            General, Dado do Mentiroso
    nucleo-palavras/         cruzadas, roda de letras, Termo
    nucleo-trivia/           trivia e filme por pistas
    nucleo-tabuleiro/        jogos para 2
    nucleo-estado/           Resta Um, Water Sort, desbloqueio, setas, desembaraço
    geo/                     jogos de geografia
  tools/
    dados/                   scripts que montam os bancos a partir das fontes abertas
    lotes/                   geração em lote no computador (Sudoku combinado, cruzadas)
  data/                      bancos gerados (JSON), cada um com arquivo de licença ao lado
  Makefile  LICENSE  CREDITS.md  README.md  CLAUDE.md
```

Contrato comum (ponto de partida; ajuste se precisar):

```ts
export interface Jogo<Estado, Jogada, Config> {
  id: string;
  nome: string;
  novo(config: Config, semente: string): Estado;   // mesma semente, mesmo jogo
  jogadasValidas?(estado: Estado): Jogada[];
  jogar(estado: Estado, jogada: Jogada): Estado;   // imutável, facilita desfazer
  resultado(estado: Estado): 'andamento' | 'vitoria' | 'derrota' | 'empate';
  serializar(estado: Estado): string;
  desserializar(texto: string): Estado;
}
```

- Sementes permitem repetir partidas e ter desafio do dia.
- Geradores pesados rodam em Web Worker.
- Desfazer por pilha de estados.
- Uma partida em andamento por jogo, mais estatísticas e recordes, no IndexedDB.
- Testes unitários (Vitest) em todos os núcleos.

## Visual: Open Design

- **Origem:** o design system vem do repositório [AndrExAgris/OpenDesign](https://github.com/AndrExAgris/OpenDesign) (clone local em `../OpenDesign`). `packages/ui/open-design/` é uma cópia feita pelo instalador de lá; `OPEN-DESIGN.md` dentro dela registra a tag, o commit e o hash de cada arquivo. O Vite serve a pasta em `/open-design/` e a copia no build (plugin `ja-open-design`).
- **Não edite `packages/ui/open-design/`.** Componente que falta ou ajuste do design system: faça no OpenDesign (commit e tag nova) e atualize a cópia, na raiz do OpenDesign, com `python3 ferramentas/instalar.py web ../JogosMobile/packages/ui/open-design`. O instalador para se algum arquivo da cópia tiver sido editado aqui.
- **Migração para a 2.0 (13/12/2026):** só tema escuro, com OLED opcional. A Aparência é a do Open Design (`<div data-od-aparencia>` + `OpenDesign.montarAparencia()`: cor de destaque, OLED, profundidade ao toque, animações e densidade); a seção "Ícones dos jogos" continua do app. Cartões de categoria e de jogo são os `.cartao-atalho` do Open Design (`data-categoria` com o id da família) e as miniaturas usam `.quadro-icone`.
- **Toque antes de navegar** (Open Design 2.0.4, especificação 6.3): o `open-design.js` marca o pressionado no `pointerdown` e atrasa o clique do que leva a outra tela. Todo botão ou link que troca de tela (`ir(...)`, `voltar(...)`, `navegar(...)`, o Jogar da tela antes do jogo) leva `data-od-navega`; tela nova: marque também.
- **Fundo** (Open Design 2.1.0): Cinza, Ardósia ou OLED, na Aparência do Open Design (`data-superficie` = `padrao`, `ardosia` ou `oled`).
- `<html lang="pt-BR" data-familia="orange" data-superficie="padrao" data-od-toque="afunda" data-densidade="equilibrada" data-od-chave="jogos-abertos">`. Carregar `tokens/tokens.css`, `componentes/open-design.css` e `componentes/open-design.js`, nesta ordem. Fontes locais: Inter na interface, Source Serif 4 só em leitura longa e títulos editoriais, JetBrains Mono em valores técnicos.
- Nunca usar cor de destaque pelo nome: só `primaria`, `secundaria` e as cores de estado, sempre por variável. Cores fixas (categorias, peças, paletas dos jogos) usam as famílias da 2.0: `var(--primitive-color-<família>-action)` e `-on-action`, ou `data-categoria`. Ids: orange, teal, violet, plum, emerald, fern, copper, gold, steel, graphite, wine, abyssal (das cores antigas: Índigo → abyssal, Malva → plum, Lima → emerald, Fúcsia → wine, Oliva → fern, Bronze → copper).
- Cantos de 8 px, sem pílulas; botões com relevo; um botão principal (laranja) por tela.
- Secundária (a tonal da 2.0) para etiquetas e para o segundo jogador.
- Celular: navegação inferior (com "Mais" abrindo uma página). Desktop: navegação lateral. Configurações sempre no lugar que o README indica.
- Sem tema claro na 2.0. A aparência só muda nas configurações (Mais → Aparência).
- Ícones: Tabler Icons (outline), SVG inline copiado para o projeto.
- Peças próprias dos jogos (tabuleiro, célula, carta, teclado) viram classes com prefixo `ja-`, usando só variáveis do sistema.

Estados de célula nos puzzles:

- Linha, coluna e caixa da seleção: fundo `superficie` (cinza neutro), nunca tom de laranja.
- Célula selecionada: fundo `primaria-fundo` com anel `primaria-texto`.
- Número dado: `texto`. Número do jogador: `primaria-texto`.
- Erro: o número em `erro-texto` e sublinhado. No Sudoku (pedido de 02/12/2026), a casa do número errado também fica com fundo `erro-fundo` e anel `erro`, e a seleção é só borda `primaria` com fundo cinza claro.

## Plataformas

| Item | Valor |
| --- | --- |
| Galaxy S20 FE | Última versão: Android 13. É o limite inferior |
| Galaxy A24 | Android 16 |
| Capacitor 8 | minSdk 24, target SDK 36, WebView Chrome 60+ |
| Tamanho do APK | Meta: 10 a 20 MB com tudo dentro (offline) |
| Distribuição | Releases do GitHub; o Obtainium lê a tag e baixa o `.apk` anexado |

## Catálogo da v1

Implemente motor por motor; o primeiro jogo de cada grupo destrava os outros. 1P = sozinho; 2P = dois no mesmo aparelho.

| Motor | Jogos | Notas |
| --- | --- | --- |
| Grade | Minas, Sudoku (padrão e com regras combinadas), Lâmpadas (Akari), Tele (Sumplete), Tendas, Pontes (Hashi), Kings (Queens), Linkar números (Numberlink) | Minas sem chute (o Mosaico saiu a pedido do André em 28/11/2026) |
| Números | Alvo com 6 números | 4 operações para chegar ao alvo |
| Palavras | Palavras cruzadas, Roda de letras, Termo (com Dueto e Quarteto) | Respostas sem acento nem cedilha |
| Conhecimento | Trivia por categorias, Filme por pistas | Mesmo banco de dados |
| Geografia | Globle, Globle Capitals, Worldle, Flagle, De que país é a bandeira, Travle, Countryle | Base de países única |
| Cartas | Klondike (1 e 3 cartas), Spider (1, 2 e 4 naipes), FreeCell, Pirâmide, TriPeaks/Golf, Blackjack | Um baralho, várias regras |
| Dados | General (Yahtzee), Dado do Mentiroso | No Mentiroso, cada um espia os próprios dados na sua vez |
| Estado | Resta Um (tabuleiros fixos, sem gerador), Water Sort, Desbloqueio (Rush Hour/Klotski), Setas (plano e cubo), Desembaraço | Gerar embaralhando a partir do resolvido |
| Tabuleiro 2P | Connect 4, Trilha, Damas (regra brasileira), Reversi, Xadrez, Go (9×9, 13×13, 19×19), Ludo (2 a 4), Jogo Real de Ur, Sinuca 8 bolas | Sem IA na v1 |

**Trivia**: aparecem as 6 categorias (Mundo, Artes e Entretenimento, Sociedade, Ciência e Tecnologia, Esporte e Lazer, Variedades); o jogador escolhe uma e sai uma pergunta dela. Cada acerto vale 1 ponto; 3 erros encerram (sem aposta, sem categoria Brasil). Modos: 1P (recorde) e 2P ou mais (alternando). Cada pergunta tem nota de dificuldade de 1 a 5 (`tools/dados/dificuldade.mjs`), usada no Rumo ao Milhão.

**Filme por pistas**: adivinhar o filme com até 6 pistas reveladas aos poucos (ano, gênero, país, diretor, elenco principal, prêmio), com autocompletar a partir da lista de filmes do banco.

Já entraram depois da v1: Torre de Hanói, Cifra de César, Nonograma, Charada de Einstein, Apague as Luzes, Batalha Naval, Sequência de Cores, Rumo ao Milhão, Quem Sou Eu, 2048, Blocos, Truco, Pôquer, Mahjong, Dominó, Jogo da Velha, Pontinhos, Quebra-Tijolos, Forca, Escada de Palavras, Criptograma, Slitherlink, Gamão, Pife, Canastra, Ponto Certo (antes Termômetro), Dois Eixos, Pistas de Cor, De 1 a 10, Linha do Tempo, Conexões, Cobrinha, Despenca e Cidade Dorme. Ideias para depois (só se o André pedir): Caça-palavras e Pinball (saiu na v0.30.1, em 15/12/2026, porque ainda estava ruim; o código está no histórico do Git, até a tag v0.30.0). Saíram da lista de ideias em 14/12/2026, a pedido do André: os de lógica sugeridos (Kakuro, KenKen, Takuzu, Futoshiki, Nurikabe, Hitori, 24, Quebra-cabeça de 15, Sokoban), Soletra, Mapa mudo, Copas, Farkle, Mancala, Gomoku, Jogo da velha supremo, Stockfish no xadrez, War, bubble shooter, jogos do tipo Candy Crush e Contexto.

## Motores e geradores

### Coleção do Simon Tatham (MIT)

Porte os geradores úteis da Simon Tatham's Portable Puzzle Collection (https://www.chiark.greenend.org.uk/~sgtatham/puzzles/): só a parte de geração, com a interface feita no Open Design. Todo puzzle gerado lá tem solução sem chute.

| Nosso jogo | Tatham |
| --- | --- |
| Minas | Mines |
| Lâmpadas | Light Up |
| Tendas | Tents |
| Pontes | Bridges |
| Desembaraço | Untangle |
| Resta Um | Pegs (só os tabuleiros fixos) |

Outros motores abertos podem ser portados se a licença for compatível com GPL-3.0, sempre com crédito. Kings, Linkar números, Tele, Water Sort, Desbloqueio e Setas precisam de gerador próprio; os de estado saem embaralhando a partir do resolvido, com dificuldade pelo número mínimo de movimentos (BFS).

### Onde gerar

| Jogo | Onde |
| --- | --- |
| Sudoku (padrão e com regras combinadas) | No celular, na hora, com o gerador próprio (o banco do Sudoku Exchange e o lote no computador foram abandonados em 14/12/2026) |
| Palavras cruzadas (grade compacta) | Lote no computador |
| Todo o resto | No celular, na hora |

### Sudoku com regras combinadas

O foco do Sudoku são puzzles difíceis com várias regras ao mesmo tempo (o padrão quase não vai ser jogado). Regras da v1:

- Pares de células: anti-rei, anti-cavalo, não consecutivo, Kropki (branco: consecutivos; preto: um é o dobro do outro), XV (X: somam 10; V: somam 5), par e ímpar.
- Regiões: diagonais (X), killer (cage com soma, sem repetição).
- Linhas: termômetro (crescente do bulbo à ponta) e palíndromo (lê igual nos dois sentidos). Seta, German whispers, renban e little killer saíram dos planos em 14/12/2026.
- Combinações sem solução nenhuma (busca completa em 14/12/2026): diagonais + anti-rei + anti-cavalo, diagonais + anti-cavalo + não consecutivo e diagonais + anti-rei + não consecutivo (`COMBINACOES_IMPOSSIVEIS`). A tela de regras avisa e o gerador recusa na hora.

Referências: Interactive Sudoku Solver (https://github.com/sigh/Interactive-Sudoku-Solver, MIT, JavaScript, conta soluções e checa unicidade), SudokuSolver do Rangsk (https://github.com/dclamage/SudokuSolver, GPL-3.0, C#, caminho lógico com técnicas humanas) e bcrist/sudoku (https://github.com/bcrist/sudoku, MIT).

Receita do gerador:

1. Modelar a grade como células mais uma lista de restrições, cada uma com seu propagador de candidatos.
2. Gerar uma solução que respeite as regras globais escolhidas. Sem solução no tempo limite, marcar a combinação como inviável e avisar (há combinações sem solução, como X + anti-cavalo + anti-rei + não consecutivo + grupos disjuntos).
3. Adicionar pistas de regra coerentes com a solução (cages, linhas, pontos), uma por vez, priorizando a que mais corta candidatos, até a contagem de soluções dar 1. Com regras globais fortes quase não precisa de dígito dado (o Miracle Sudoku tem solução única com dois).
4. Minimizar: tentar tirar cada pista e cada dígito dado, mantendo a unicidade.
5. Unicidade: contagem com limite 2 (propagação + ramificação); no lote, conferir também com SAT (achar solução, proibir, procurar outra).
6. Dificuldade por solucionador de técnicas humanas: fácil (singles e propagação direta), médio (pares e combinações de soma), difícil (X-wing e interação entre regras). Sem nível extremo (decidido em 14/12/2026). Rejeitar o que exige chute.

### Palavras cruzadas

Problema de restrições: cada espaço é uma variável, as palavras do banco são os valores.

1. Indexar as palavras por tamanho e por (posição, letra) com conjuntos de bits.
2. Preencher primeiro o espaço com menos candidatos; testar palavras por pontuação (tem dica boa, é frequente, não repetida).
3. Depois de cada palavra, recalcular os espaços que cruzam; sem candidato, voltar.
4. Estourou o tempo: recomeçar com outra semente ou outro modelo de grade.
5. Nota de dificuldade pela frequência das palavras e pelo tipo de dica.

Formatos: layout livre (gerado no celular, sempre fecha) e depois grade compacta de 5×5 a 9×9 com modelos de casas pretas (gerada em lote). Cruzadinha direta (dica dentro da casa) fica para depois.

## Dados

Bancos montados por scripts em `tools/dados/` a partir de fontes abertas; resultado em `data/`, com a licença de cada fonte ao lado. Regra de ouro do conteúdo: **qualquer pessoa de qualquer lugar do Brasil tem que conseguir responder**. Nada que só é famoso numa cidade, num estado ou só nos Estados Unidos.

### Palavras e dicas

| Fonte | Uso | Licença |
| --- | --- | --- |
| pythonprobr/palavras (https://github.com/pythonprobr/palavras) | Palavras válidas (filtrar nomes próprios e raras) | MPL-2.0 |
| Dicionário do teclado do Android (AOSP LatinIME, pt_BR) | Frequência de uso; respostas do Termo | Apache 2.0 (conferir no arquivo) |
| Dicionário Aberto | Definições (dicionário antigo; reescrever) | Domínio público |
| OpenWordNet-PT | Sinônimos | Aberta (conferir no repositório) |
| Wikcionário, via Wiktextract (https://github.com/tatuylonen/wiktextract) | Definições e sinônimos atuais | CC BY-SA |
| Wikidata | Nomes próprios, fatos para dicas e perguntas | CC0 |

Dicas: modelos a partir dos fatos do Wikidata para nomes próprios ("Capital do Peru", "Pintor de Guernica"); sinônimo ou definição encurtada para palavras comuns; reescrita em lote para deixar cada dica curta e atual; revisão por amostragem. Respostas sem acento nem cedilha. Estimativa: 25 a 40 mil palavras comuns com dica.

### Nomes próprios: só os realmente famosos

Meta de cerca de 3 mil nomes próprios no total (pessoas, lugares, empresas e marcas, obras). Qualquer época e área (pintores, cantores, influenciadores, políticos, presidentes do Brasil, atletas, cientistas, "o primeiro a fazer algo grande"), desde que a fama seja nacional ou mundial. Filtro a calibrar mostrando amostras ao André:

1. Famosos no mundo: muitos sitelinks no Wikidata (começar com corte em torno de 40).
2. Famosos no Brasil: artigo na Wikipédia em português, alguns sitelinks em outras línguas e audiência alta na Wikipédia em português.
3. Excluir cargos e categorias locais (vereadores, deputados estaduais, personalidades de uma cidade) e classificar cada nome restante em "conhecido no Brasil inteiro?", com revisão humana dos duvidosos.
4. Exigir rótulo e descrição em português.

### Trivia

1. Banco principal: perguntas por modelo a partir do Wikidata, já em português ("Quem pintou X?", "Qual é a capital de X?", "Quem dirigiu o filme X?"), com opções erradas do mesmo tipo e o mesmo filtro de fama.
2. Complemento traduzido: OpenTriviaQA (https://github.com/uberspot/OpenTriviaQA, cerca de 49,6 mil perguntas, CC BY-SA 4.0) e Open Trivia DB (https://opentdb.com, CC BY-SA 4.0).
3. Filtrar antes de traduzir: identificar as entidades de cada pergunta, checar no Wikidata se têm artigo em português e fama suficiente, e descartar o que só um americano saberia (ligas, programas de TV, política local) e perguntas muito abstratas sobre arte.
4. Encaixar cada pergunta numa das 6 categorias. Tradução de banco CC BY-SA continua CC BY-SA: esse banco fica em arquivo separado, com a licença e os créditos.

### Filme por pistas

Filmes do Wikidata com rótulo em português e fama mundial, com ano (P577), gênero (P136), país (P495), diretor (P57), elenco (P161) e prêmios (P166). Os mesmos filmes alimentam a trivia.

### Países

| Base | Fonte | Licença |
| --- | --- | --- |
| Formas dos países | Natural Earth 1:110m | Domínio público |
| Capitais, vizinhos, população, ISO | mledoze/countries (https://github.com/mledoze/countries) | ODbL 1.0 (atribuição; base derivada sob ODbL) |
| Bandeiras | flag-icons (https://github.com/lipis/flag-icons) | MIT |

## Licenças, créditos e assets

- Código: GPL-3.0; código de terceiros só com licença compatível, mantendo os avisos de copyright.
- Dados: cada banco em `data/` com arquivo de licença ao lado; CC BY-SA e ODbL em arquivos separados, com atribuição.
- `CREDITS.md` atualizado no mesmo commit em que qualquer asset, dado ou código de terceiros entra.

| Asset | Pacote | Licença |
| --- | --- | --- |
| Bandeiras | flag-icons (formato 4:3) | MIT |
| Baralho | CardMeister (https://github.com/cardmeister/cardmeister.github.io); alternativas: Vector Playing Cards de Byron Knoll (CC0), SVG-cards (LGPL-2.1) | Unlicense |
| Peças de xadrez | Cburnett | GPLv2 ou posterior |
| Peças, dados, fichas | Kenney Board Game Pack (https://kenney.nl/assets/boardgame-pack) | CC0 |
| Ícones de jogo | Kenney Board Game Icons | CC0 |
| Ícones de interface | Tabler Icons | MIT |

Peças de damas, Go, Trilha, Connect 4, Reversi, Ur, Resta Um e os tubos do Water Sort: desenhar em SVG próprio, nas cores do Open Design.

## Marcos

1. **Base**: repositório, monorepo, PWA, Capacitor, Docker com Makefile, CI com release do APK, base comum do app e Minas completo.
2. **Grade**: Sudoku padrão (banco), motor do Sudoku com regras combinadas (com o lote), depois os outros puzzles de grade.
3. **Cartas e dados**: baralho, paciências, Blackjack, General, Dado do Mentiroso.
4. **Estado e tabuleiro**: Resta Um, Water Sort, Desbloqueio, Setas, Desembaraço e os jogos para 2.
5. **Dados e conhecimento**: pipelines de palavras, dicas, nomes próprios e trivia; cruzadas, roda de letras, Termo, trivia e filme por pistas.
6. **Geografia**: base de países e os 7 jogos.
7. **Acabamento**: estatísticas, desafio do dia por semente, revisão visual e release 1.0.

A cada marco: testes dos núcleos passando, APK gerado no CI e um release para o André testar nos dois celulares.

## Como trabalhar neste projeto

- Fale com o André em português.
- Antes de começar um marco, mostre um plano curto e espere o ok.
- Decisões de jogabilidade (configurações, pontuação, regras opcionais): pergunte em vez de supor.
- Commits pequenos e descritivos, em português.
- Nunca commite keystore, senhas ou `.env`.
- Atualize a seção "Estado atual" abaixo ao fim de cada sessão.

## Estado atual

- Marco 1 (base) concluído em 22/11/2026: repositório público, monorepo, PWA, Docker, Capacitor, CI com release do APK, Minas. Gerador do Mines portado para TypeScript (~3 ms no Difícil, sem Web Worker); os outros geradores do Tatham seguem o mesmo caminho.
- Catálogo inteiro implementado (53 jogos) e três rodadas de correções pedidas pelo André (releases v0.3.0 a v0.6.0, todas em 22/11/2026).
- Infra comum em `apps/web/src/lib/jogo/`: Sessao, Casca (faixa, fim de jogo preso ao pé da tela, rodapé), Escolha, Jogadores (com "pensando"), Status (linha de aviso com altura reservada), TecladoLetras e CampoTeclado (teclado do app, colado no fundo), computador (`computador.svelte.ts`, worker `ia`), avisos curtos.
- Regras de layout pedidas pelo André: nada interativo atrás da barra do sistema (`--ja-seguro-baixo`); teclado sempre colado no fundo; mensagens não empurram o tabuleiro (linha reservada ou cartão preso ao pé da tela).
- Site público: https://andrexagris.github.io/JogosMobile/ (GitHub Pages).
- Quarta rodada de correções (28/11/2026): Mosaico removido (52 jogos); toque longo leva direto ao estado de descarte (Akari, Tendas, Rainhas, Sumplete, Nonograma; ação `use:segurar` em `lib/jogo/segurar.ts`); Sudoku com layout novo inspirado no LogicWiz; Charada com reserva de 5 jogos prontos (Difícil e Desafio, worker próprio), "jogo anterior" (`guardarUltimo` na Sessao), opções com emoji/cor na casa, dicas usadas no fim e destaque das dicas de uma linha ou casa; Tendas acusam tenda sem árvore (a verificação já era pelas regras; gerador conferido com solução única); Nonograma valida pelas pistas e fica centralizado; Pontes com folga de toque; Trilha com arraste; Cruzadas com dica, setas e Verificar presos ao teclado.
- Quinta rodada (28/11/2026): Sudoku com o dígito escolhido valendo nos dois modos (número e notas) e destacando números e notas; Charada com tabuleiro preso no topo, ícones no lugar dos nomes das categorias, iniciais nas células, uma dica por vez com célula ampliada embaixo e botão para a lista de todas as dicas.
- Banco de conhecimento em SQLite (decidido com o André em 28/11/2026, licença CC BY-SA 4.0 para o arquivo todo; 6 categorias mantidas): `tools/dados/montar.mjs` gera `data/conhecimento/banco.sqlite` (não vai para o git; o `pnpm install` gera, inclusive no CI) com as tabelas `perguntas` (todas, com a fonte), `quiz`, `milhao`, `cruzadas` e `fontes`. O app lê com o sql.js (`apps/web/src/lib/banco.ts`); os núcleos recebem a lista pronta. Fontes: modelos do Wikidata (`tools/dados/gerado/wikidata.json`, refeito por `node tools/dados/wikidata.mjs`, que usa o cache em `tools/dados/.cache`), escritas à mão (`tools/dados/curadas/*.txt`, formato `nota|pergunta|certa|errada|errada|errada|dica de cruzada`, `@tema` por bloco), perguntas com imagem (`banco.mjs`) e traduções (`tools/dados/traducoes/*.txt`, formato `id|nota|pergunta|certa|errada|errada|errada|dica`, com `@categoria` e `@tema`; recusadas em `recusadas.txt`).
- Traduções: Open Trivia DB inteiro revisado (1.083 traduzidas, o resto recusado: americano, nicho, depende do inglês, repetido). Falta o OpenTriviaQA (~19 mil depois do filtro automático): `node tools/dados/fontes/pendentes.mjs resumo` mostra o que falta; `pendentes.mjs otqa <categoria> 100` lista um lote. Baixar as fontes: `git clone https://github.com/uberspot/OpenTriviaQA tools/dados/.cache/fontes/OpenTriviaQA` e `node tools/dados/fontes/baixar-opentdb.mjs`. Total hoje: 4.858 perguntas. O André aponta erros de tradução jogando; corrigir direto no `.txt` (procurar pelo texto).
- Regra de Ciência e Tecnologia (pedida pelo André): curiosidades de tecnologia sim ("primeiro smartphone", "quem inventou o mouse"); "quem fez o produto ou o jogo X" vai para Variedades (`@tema marcas` ou `marcas-de-tecnologia`) ou Artes. Contagens de Copa vêm com "até 2022".
- Sexta rodada (30/11/2026): saíram Pirâmide, TriPeaks, Golf, Sinuca e Jogo da Memória; entraram 2048 (`nucleo-numeros/dois-mil`, 4 × 4 e 5 × 5, com desfazer) e Blocos (`nucleo-grade/blocos`, grade 9 × 9 que limpa linhas, colunas e quadrados 3 × 3; peças arrastadas, desenhadas acima do dedo). Tela inicial com as categorias em 2 colunas e "Jogados por último"; cada categoria tem a sua tela (`/categoria/<id>`), e o voltar de um jogo aberto por link vai para a categoria dele. Escolha de partida com cabeçalho do jogo. Vinte e Um sobre a mesa de cassino reaproveitável (`lib/jogo/cassino/Mesa.svelte` e `Ficha.svelte`). Teclado do sistema em todos os jogos menos o Termo (que mantém o teclado colorido do app): `ligarTeclado` em `lib/plataforma.ts` ajusta `--altura-tela` ao espaço visível (visualViewport; no APK, plugin `@capacitor/keyboard` com `resizeOnFullScreen` e `adjustResize` no manifesto); campos de palpite em `CampoTeclado.svelte` (input de verdade) e cruzadas com campo escondido (`EntradaLetras.svelte`, lê as letras pela diferença do valor, porque o teclado do Android manda keydown 229). Sudoku: anotação automática corta candidatos pelas regras extras (termômetro, killer, Kropki, XV) e arrastar sem dígito travado seleciona várias casas. Charada: topo inteiro fixo, só as dicas rolam; tocar de novo na célula tira a seleção. Lâmpadas: vitória por qualquer solução válida, conferida em toda mudança (opção `venceu` da Sessao, usada também em Tendas, Rainhas e Sumplete) e contagem de lâmpadas da solução de referência no fim. Campo Minado: pinça até caber o tabuleiro inteiro. Geografia: seta no País pela Distância, mapa numa área quase quadrada, Pistas em cartões. Quem Sou Eu: abas Aleatório e Escolher categoria, tempo "1:30".
- Banco de perguntas revisado (30/11/2026): notas de dificuldade refeitas uma a uma nas curadas e nas traduções (antes quase todas as curadas eram 3, e o Rumo ao Milhão ficava sem progressão); elenco do Wikidata só com quem atua (P106 de ator, sem diretor, roteirista nem autor da obra original: 2001 listava Arthur C. Clarke); Nobel só com premiados muito conhecidos; 51 traduções recusadas por serem de nicho americano ou britânico (música, Hollywood, futebol inglês, Watergate).
- Sétima rodada (30/11/2026): indicação de jogadores só nos jogos para mais de um; jogos de cada categoria em grid de 2 colunas; ícones quase quadrados (a categoria virou uma "pasta" 2 × 2 com os desenhos de 4 jogos; o conflito com as classes `.ja-categoria` do Perguntas foi resolvido renomeando as dele para `.ja-tema`). Jogos com um modo só (Blocos, FreeCell, Vinte e Um, Rumo ao Milhão e 5 de geografia) começam direto, sem tela de escolha; com partida guardada, ela abre por trás de uma pergunta Continuar / Novo jogo (lógica na Casca, `unica`). Nonograma com tabuleiro no alto e ações logo abaixo. Charada: dica cumprida pelo tabuleiro fica apagada e vai sozinha para o fim (sem tocar; botão "Resolvida" saiu). 2048 sem o 3 × 3. Blocos com a peça sob o dedo, no ponto em que foi pegada. Cruzadas: campo sem sugestões (autocorrect/autocomplete/spellcheck desligados e composição encerrada ao trocar de palavra), Enter passa para a próxima, com o teclado aberto tudo cabe acima dele (grade num contêiner com `container-type: size`, Verificar foi para a faixa, lista de dicas some) e mais difíceis (fora as 250 palavras mais básicas e as dicas que entregam a resposta: `dicaFraca` em `nucleo-palavras/cruzadas`). Filme: ano só aparece para separar títulos repetidos.
- Perguntas (30/11/2026): categorias pela definição do jogo Quest (Grow), que deu nome às 6: Mundo = história geral, geografia geral, fenômenos naturais, política, economia, turismo e religião; Sociedade = personalidades, celebridades, costumes, curiosidades, negócios, moda e gastronomia; Variedades = todas misturadas. A categoria final sai do tipo em `categoriaFinal` (`tools/dados/banco.mjs`), sem mexer nos arquivos. Sorteio por família de tipo (países, bandeiras, história antiga, século XX, filmes...; `familia` em `nucleo-trivia/perguntas`), com peso pelo logaritmo do tamanho e penalidade forte para o tipo e a família que saíram há pouco (teste: em 12 perguntas nenhum tipo sai mais de 3 vezes). Traduzidos do OpenTriviaQA: história, pessoas, religião, humanidades, mundo e passatempos (cerca de 400); escritas à mão 70 perguntas brasileiras regionais (folclore por região, comidas típicas, revoltas e fatos históricos). Critério novo do André: pode ter cultura britânica ou americana conhecida no mundo todo (Doctor Who, Sherlock, Monty Python, Hollywood) e fatos históricos relevantes (Pearl Harbor); nada de curiosidade local de um estado americano; do Brasil pode ser regional. Total: 5.172 perguntas.
- Jogos em grupo (30/11/2026), categoria nova "Em grupo" (com o Quem Sou Eu): Impostor (3 a 15 jogadores, 1 ou 2 impostores, temas como os do Quem Sou Eu mais Aleatório; o impostor recebe uma palavra parecida e, por padrão, não sabe que é o impostor; quem começa nunca é impostor), Mímica e Desenho (modos Desenho, Mímica, Explicar, Sons e Sortear o modo; relógio opcional; sem placar) e Stop (saiu em 14/12/2026, v0.27.0: foi para o Assistente de Tabuleiro, junto com as 90 categorias). Núcleo em `nucleo-trivia/grupo`, listas próprias em `data/grupo` (262 pares do Impostor, 255 palavras da mímica).
- Multiplayer local (02/12/2026), seguindo o documento "Minijogos: multiplayer local" do André, etapa por etapa. Pacote `packages/multi` (lógica pura): contrato `JogoMulti` (setup, aplicarAcao, visao, vez, fim, prazo), mensagens com seq e id de ação, `Host` (autoridade: valida, transmite, pausa quando alguém da partida cai, prazo com o host como relógio, placar da sala, ranking de sucessão por latência), `Cliente` (estado completo replicado, ações pendentes reenviadas após queda), transporte em memória e testes com bots (partidas inteiras com quedas aleatórias). Tempos em `packages/multi/src/tempos.ts` (5 s, 15 s, 30 s, para calibrar nos celulares). Jogos: Quatro em Linha, Trilha (com empate provisório após 50 lances sem captura), Xadrez, Batalha Naval (preparação simultânea), Damas (empate provisório após 20 lances só de damas sem captura), Reversi, Go (tamanho escolhido pelo host, opções do jogo no saguão) Ur (dados tirados da semente e do número de lançamentos), Dado Mentiroso (2 a 6, cada um vê só os próprios dados, coringa como opção do host) e General (2 a 4, tabela como opção do host). Quiz em grupo (2 a 8): o banco só é carregado no host, que sorteia cada pergunta pelo gancho `automatica` do `JogoMulti` (recursos passados ao `Host`); os outros recebem só a pergunta. Impostor (3 a 8): cada um vê só a própria palavra, "Pronto para votar" e votação no app (decidido em 02/12/2026); vencem os outros se o mais votado, sem empate, for um impostor, senão vencem os impostores. Host de teste com robôs extras: `host-teste [jogo] [robôs extras]`. Truco (jogo novo em Cartas, `nucleo-cartas/truco`): paulista com o baralho espanhol, vira e manilha, truco/seis/nove/doze, mão de onze; contra o computador (1 contra 1 ou 2 contra 2 com parceiro do computador), passando o aparelho e em rede (2 ou 4, campo `quantidades` do `JogoMulti`; com 4, quem sai faz a dupla perder). Carta coberta desde a v0.29.0. Pôquer (jogo novo em Cartas, `nucleo-cartas/poquer`): Texas Hold'em sem limite, 1.000 fichas, blinds 10/20, potes paralelos, IA por equidade (Monte Carlo); contra 1, 3 ou 5 computadores, passando o aparelho (2 a 8) e em rede (2 a 8; quem sai larga a mão e fica fora). Ludo em rede (2 a 4, dado pela semente; quem sai tem os peões tirados), com o tabuleiro em `jogos/ludo/TabuleiroLudo.svelte`. No APK: plugin Kotlin `ServidorSalaPlugin` (Java-WebSocket) em `apps/web/android/.../sala/`, `allowMixedContent` e `usesCleartextTraffic` ligados (o app é https://localhost e a sala é ws://), permissão de câmera. No app: `lib/multi/` (sala, canal WebSocket, leitor de QR com jsQR, QR com uqr) e `telas/multi/` (Multiplayer, Perfil, Criar sala, Entrar, Sala); tabuleiros multiplayer em `jogos/*/…Multi.svelte`. Barra inferior: Multiplayer, Jogos, Mais (Recordes dentro de Mais). Host de teste no computador: `pnpm --filter @ja/multi host-teste [jogo]` (o site em modo dev entra colando o convite). Feito: etapas 1 a 5 (modos "Usar esta rede" e "Criar rede" com LocalOnlyHotspot no host e WifiNetworkSpecifier nos outros, plugin `RedeSalaPlugin`; robustez no Android com `AparelhoSalaPlugin`: tela ligada na partida, serviço em primeiro plano `SalaServico` no host com travas de Wi-Fi e CPU e notificação, pedido para tirar da otimização de bateria na primeira sala, reconexão ao voltar do segundo plano, aviso de jogos fora por versão diferente; placar da sala por jogo no saguão e no fim da partida; quedas com reconexão automática pelo token, espera e decisão do host, sucessão com "Criar nova sala?" para o primeiro do ranking, mandato, novo host adota o estado mais recente, sala salva no aparelho para "Voltar para a sala" depois de o app ser fechado). Etapas 1 a 9 feitas; falta o André testar tudo nos dois celulares e calibrar os tempos.
- Oitava rodada (02/12/2026, v0.15.0 e v0.16.0): placar da sala numa página própria (`telas/multi/Placar.svelte`, histórico no `Saguao`); jogos do saguão em grid de miniaturas; Desistir e Propor empate em toda partida multiplayer (mensagens `desistir`, `propor-empate`, `responder-empate`; nova proposta só 2 lances depois de uma recusa); escolha da partida em dois passos na `Escolha.svelte` (agrupa sozinha as opções `ia-*` e as numéricas); "Perguntas por Categoria" virou "Quiz"; cartas com as artes do Assistente de Tabuleiro (`lib/cartas/artes.ts`, WebP em `assets/cartas/`); Truco e Pôquer novos em Cartas; Quiz, Impostor, Truco, Pôquer e Ludo no multiplayer.
- Nona rodada (02/12/2026, v0.17.0 a v0.19.0). Multiplayer: Desistir e Propor empate como ícones no cabeçalho da partida; no fim de cada partida, cartão para todos com foto, nome, cor, vitórias por jogo e total (`lib/multi/ResumoSala.svelte`, também na página do placar); "Fechar sala" manda todos saírem; quem fecha o app (`pagehide`) ou fica 10 minutos sem tocar na tela sai da sala e para de reconectar (`INATIVO_MS` em `sala.svelte.ts`); a "sala salva" saiu. Sudoku: 3 vidas (`manter` da Sessao preserva os erros ao desfazer e refazer), número errado com fundo `erro-fundo` travando o resto até ser apagado ou desfeito, botão Dica (`dicaSudoku` no núcleo: último candidato, único lugar, e antes par, apontamento, redução caixa-linha e X-wing, com as diagonais como unidades; sem nada simples, dá o número da solução) e seleção só com borda `primaria` e cinza claro; todos os números em negrito. Truco, Pôquer, Dado Mentiroso e Batalha Naval sem o modo de passar o aparelho; Quem Sou Eu só com o Rápido. Jogos novos: Jogo da Velha (clássico e 3 × 3 tabuleiros, `nucleo-tabuleiro/velha`), Pontinhos (3, 5 e 7 caixas; o difícil faz conta exata com memória quando sobram até 16 riscos, `nucleo-tabuleiro/pontinhos`), Dominó (`nucleo-tabuleiro/domino`, mesa em `jogos/domino/MesaDomino.svelte`), Mahjong Paciência (`nucleo-cartas/mahjong-paciencia`: formações Pirâmide 80, Fortaleza 96 e Torres 142, gerador que monta os pares na ordem inversa da retirada e guarda essa ordem para a dica; embaralhar refaz com solução) e Mahjong (`nucleo-cartas/mahjong`: shanten para o computador; na rede, o gancho `automatica` joga pelos lugares vazios e pelos de quem sai). Peças de Mahjong do samoheen/mahjong-tiles (CC0) em `assets/mahjong/`: o SVG só traz a face; o corpo da peça é CSS (`.ja-mahjong-peca`, `.ja-mj-peca`). A categoria Cartas virou "Cartas e peças" (id `cartas` mantido). Computador também no Go (heurística tática com influência; o difícil olha a melhor resposta) e no Ludo (contra 1, 2 ou 3).
- Décima rodada (03/12/2026, v0.20.0): Rumo ao Milhão virou "Quem Quer Ter um Milhão" (não há banco aberto de perguntas de programa de TV; segue o nosso); Pôquer Fechado (`nucleo-cartas/poquer-fechado`, troca até 3 cartas ou 4 com Ás, computador e rede de 2 a 6); Adivinhe o Filme refeito pelas maiores bilheterias do Wikidata (P2142) mais os famosos, com animações (vozes P725), elenco na ordem da página do filme (`.cache/wd-creditos.json`), títulos brasileiros com o mapa `tools/dados/filmes/titulos.txt` e listas Populares, Todos, Animação e por década (70 a 2020); Como jogar com o ícone do jogo (ou exemplo desenhado: Termo, Campo Minado) e regras em Literata; Quiz com mais traduções do OpenTriviaQA (esporte, personalidades, animais, gerais) e sorteio que tira o tipo que saiu 3 vezes nas últimas 12; README com os dez principais.
- Décima primeira rodada (04/12/2026, v0.20.1 e v0.21.0): abrir jogo sem a transição do ícone (era ela que travava 3 a 5 s); números só viram quantidade de jogadores em jogos para mais de um; início do multiplayer com o perfil num quadrado e Criar sala / Entrar na sala lado a lado; leitor de QR quadrado. Tela antes do jogo: seletor segmentado (até 4 opções curtas; mais que isso, folha) com a opção do meio por padrão (a última escolha continua guardada), extras entre o seletor e o Jogar; níveis Fácil, Médio e Difícil com tamanho personalizado nos extras (`lib/jogo/personalizado.svelte.ts` e `CampoPersonalizado.svelte`) em Campo Minado, Sumplete (4, 6, 8; 3 a 9), Rainhas, Ligue, Luzes, Nonograma, Akari, Tendas, Setas, Separe as Cores e Desembaraço; Desbloqueio com Especialista e Cruzadas com Grade densa nos extras. Partida guardada: "Continuar partida" no meio da tela antes do jogo, Jogar começa outra (saiu o pop-up). Controles, teclados e barra de pesquisa logo abaixo do tabuleiro (substitui a regra de colar no fundo); sugestões flutuam acima da barra; chutes de geografia por distância; País pelas Pistas com a barra no meio da altura. Cartas das paciências iguais às do pôquer (sem índice grande por cima). Livre as Setas com 3 vidas. Charada 3 × 3, 5 × 5 e 6 × 6 (5 × 7 trava o gerador).
- Décima segunda rodada (05/12/2026, v0.22.0). Android primeiro (decisão acima): o service worker procura versão nova ao voltar ao app, ao trocar de tela e a cada hora, nunca no meio de uma partida (era por isso que o site ficava parado numa versão velha); multiplayer carregado sob demanda (pacote inicial de 716 para 311 KB, com ícones Tabler sem uso removidos). Docker removido (pasta `docker/`, compose, `.dockerignore`, alvos do Makefile); README refeito (quem fez: ideia, design, análise e testes do André, programação do Claude Code; código aberto) e tela Sobre com "Idealização e design: André". Jogos novos: Cobrinha (saiu logo depois, a pedido do André) e Quebra-Tijolos (pacote novo `nucleo-acao`, em Mover e encaixar), Forca (sozinho em 3 níveis ou a dois passando o celular, palavras dos bancos do Impostor, Quem Sou Eu e países), Escada de Palavras (BFS sobre as palavras comuns, compara com o caminho mínimo), Criptograma (letras, números ou César; 106 frases de domínio público em `data/criptograma`), Slitherlink (gerador próprio com solução única, no worker), Gamão (contra o computador e em rede, sem o cubo), Pife (dois baralhos, 9 cartas, três jogos para bater; contra 1 a 3 computadores e em rede de 2 a 4) e Canastra (regra do Buraco, em duplas; contra o computador e em rede de 4). Curinga com arte própria em `Carta.svelte` (v = 0). Revisão: varredura no navegador dos 69 jogos da época sem erro nem transbordo; voltou o estilo dos botões de opção do Stop e da Mímica (sumiu junto com o modo Perguntas do Quem Sou Eu); faixa do jogo sem o texto invadir o relógio. Banco: diretores só da lista de famosos, livros só de autores com dois livros ou mais e com título em português, 60 traduções novas (esporte e personalidades) e 110 recusadas; total 5.193 perguntas.
- v0.22.1 (05/12/2026): o André testou e aprovou tudo, menos a Cobrinha, que saiu do app (tela, núcleo, teste e o ícone `snake`) e foi para as ideias para depois. Catálogo com 68 jogos.
- v0.22.2 (05/12/2026): correções de geração travada e jogador duplicado no multiplayer, Sudoku no Clássico, "Não selecionado" no personalizado e "Todos os jogos" numa tela própria.
- Correções de 05/12/2026 (depois da v0.22.1): geração travada (a Charada 6 × 6 levava até minutos no contador de soluções por força bruta e prendia o worker de todos os jogos; o contador agora propaga casas possíveis em bits, no máximo 30 ms). Proteção em `lib/jogo/gerar.ts`: filas `tela`, `reserva` e `ia` (computador num worker próprio), prazo por pedido (30 s na tela), worker encerrado e recriado ao estourar ou morrer, pedido refeito uma vez com outra semente (os jogos passam os argumentos como função). Multiplayer: jogador duplicado ao entrar pela rede Wi-Fi (o cliente era ligado ainda "desconectado" e a reconexão automática abria um segundo WebSocket sem token); agora conecta antes de ligar, o QR não é lido duas vezes e o `entrar` leva um id fixo do aparelho (`aparelho`, guardado no localStorage), com o qual o host devolve o mesmo assento. Sudoku abre no Clássico (`opcaoPadrao` na Casca/Escolha); personalizado mostra "Não selecionado"; a tela inicial termina num botão "Todos os jogos", que abre a lista completa em `/todos` (`telas/TodosJogos.svelte`).
- Décima terceira rodada (07/12/2026, v0.23.0): Charada com dificuldade pelo raciocínio (`medirDificuldade` em `nucleo-grade/charada`: segue as dicas ao pé da letra, conta saltos, em que uma dica é usada por inteiro, e hipóteses, em que supõe e chega a uma contradição; pontos = saltos + 3 × hipóteses; faixas em `FAIXAS`: Fácil 0, Médio 2 a 6, Difícil 12 a 30; tamanhos mantidos, 3, 5 e 6; depois de enxugar volta até 30% das dicas sem sair da faixa; reserva nova `charada-reserva-v2`). Roda de Letras com 4 (Fácil), 5 (Médio) e 6 letras (Difícil). Tela antes do jogo: níveis misturados com outra opção (Forca: "A dois") viram o modo "Sozinho" com a linha de níveis embaixo (`agruparNivel` na `Escolha.svelte`). Akari sem a comparação com a solução de referência. Ícones próprios: Roda, Memória em Cores (brinquedo de quatro botões), Ur (tabuleiro de 20 casas), César e Hanói (`tools/icones/desenhar.mjs`); saíram palette, spinning-wheel e mayan-pyramid (e a Caro Asercion dos créditos). Criptograma só com números; Cifra de César virou jogo próprio (`jogos/criptograma/Cesar.svelte`, mesma tela com `cifra="cesar"`, fim mostra o deslocamento; o código sempre usou um deslocamento só, e o que o André viu era provavelmente uma partida de "Letras"). Jogo novo: Torre de Hanói (`nucleo-estado/hanoi`, em Mover e encaixar). Catálogo com 70 jogos.
- Charada (08/12/2026, pedido do André): Nome sempre na primeira linha, Cor da casa na última e as do meio sorteadas e em ordem alfabética; valores em ordem alfabética; seis categorias novas (Moradia, Hobby, Comida favorita, Eletrônico, Transporte, Instrumento), cada uma com emoji e ícone; dicas em ordem fixa (`ordenarDicas`: posição primeiro, na ordem casa N, pontas, logo à esquerda/direita, à esquerda/direita, ao lado; depois por par de linhas, Nome com a 2.ª, Nome com a 3.ª...), sem dica repetida; sorteio por peso com mais "logo à esquerda/direita" e menos "ao lado" e "em algum lugar à esquerda/direita"; Fácil virou 4 × 4 com o mínimo de dicas (9 a 12, sem o acréscimo de 30%); Médio e Difícil sem mudança de faixa. Reserva `charada-reserva-v4` (guitarra e batata frita no lugar de violão e pastel, que não tinham emoji fiel).
- Refinamento visual (08/12/2026, v0.24.0 e v0.24.1 com a correção dos cartões, pedido do André): tela inicial com as categorias em 3 colunas, sem a contagem de jogos; cartões de categoria e de jogo quadrados, 3 por linha, com o fundo na cor da categoria em tom suave (misturada com `--superficie`, segue o tema) e o ícone na cor forte (`.ja-cartao-cor`; com "cor do acento", na primária; correção do André: nada de fundo na cor forte); o cartão do jogo só tem ícone e nome, com um ícone de pessoas no canto nos jogos para mais de um; "Todos os jogos" na cor de acento; lupa no topo do início abre `/todos?busca=1`; a busca acha por nome, descrição, categoria e regras do Como jogar (módulo virtual `virtual:regras` do `vite.config.ts`, carregado só ao buscar). Títulos no centro nas telas de primeiro nível (`ja-barra-centro` na `Tela.svelte`). Mais em seções: Aparência, Preferências, Progresso (com Recordes) e Sobre. Fim de partida num pop-up no centro (`lib/jogo/Fim.svelte`): "Vitória" (verde), "Derrota" (vermelho), "Empate" ou "Fim de jogo" (jogos de pontuação, prop `fimNeutro` da Casca), com Mudar opções, Novo jogo e "Ver tabuleiro" (deixa um botão no pé para reabrir); vale também no Campo Minado e no multiplayer. Confirmação ao reiniciar no meio da partida; `Carregando.svelte` (roda girando) ao abrir jogo, montar partida e entrar na sala; estados vazios na busca e nos recordes; textos secundários de 12 para 13 px; Hanói, Forca e País pelo Contorno crescem com a altura da tela.
- Open Design 2.0 (13/12/2026, v0.25.0): migração para a 2.0 do repositório OpenDesign (só tema escuro com OLED opcional, Aparência do Open Design, cartões de atalho e quadro de ícone da 2.0, cores das categorias e das peças nas famílias novas, Inter e Source Serif 4). Ver a seção "Visual: Open Design".
- Rodada da noite de 13/12/2026 (v0.26.0, pedido do André; dúvidas e decisões em `~/code/PERGUNTAS.md`): estatísticas por jogo (histórico de cada partida terminada em `historico:<jogo>` no store `estatisticas`, tela `/estatisticas/<id>` com tempo jogado, partidas, vitórias, recorde, última vez e gráficos por hora e por dia da semana; abre segurando o cartão do jogo 2 s ou por Mais → Estatísticas; caixa de números rápidos antes do jogo). Sudoku: regra "Sem vidas" combinável, rótulo "Jogo normal"/"N modificações" com o botão Regras, seleção múltipla por toque longo e dica inteligente em passos (`dicaSudoku` no núcleo, com técnicas, candidatos eliminados destacados e Aplicar/Não aplicar). Jogos novos: Termômetro e Dois Eixos (`nucleo-trivia/escala`, `multi/jogos/escala.ts`), Pistas de Cor (`nucleo-trivia/cores`, `multi/jogos/cores.ts`), De 1 a 10 (só multiplayer, `multi/jogos/de1a10.ts`, fora do catálogo: ícone por `SO_MULTI` em `lib/multi/tabuleiros.ts`), Linha do Tempo (`nucleo-trivia/linha-tempo`, banco conferido no Wikidata por `tools/dados/linha-tempo.mjs`) e Conexões (`nucleo-palavras/conexoes`, 160 quebra-cabeças de `tools/dados/conexoes.mjs`, que garante solução única). Como jogar com imagem de exemplo de cada jogo (`assets/como-jogar/`, `tools/como-jogar/capturar.mjs`). Pacote inicial de 344 para 180 KB (telas de Mais e estatísticas sob demanda). Catálogo com 75 jogos.
- Falta: seguir traduzindo o OpenTriviaQA em lotes (`pendentes.mjs resumo`), com prioridade para Sociedade e Esporte e Lazer (o que sobra de esporte é quase todo nicho americano).

Em aberto (revisado com o André em 14/12/2026; só isto continua pendente):
- Traduzir o resto do OpenTriviaQA (ver "Falta" acima).
- Multiplayer: vários assentos num aparelho só (um celular controlando dois jogadores, ou um lugar com o computador).
- Ideias: Caça-palavras e Pinball (refazer do zero; ver o histórico até a v0.30.0).
- Conexões fica como está por enquanto (pode ser revisto).
- Os bancos de perguntas e listas contam como revisados. Cruzadinha direta, o PC entrando na sala e espectadores saíram dos planos.

Decisões tomadas com o André:
- Android primeiro (05/12/2026): o alvo principal é o app; o site continua no ar (GitHub Pages, de graça, e é onde o Claude testa com Playwright), mas não precisa ficar perfeito no desktop. Projetar para o celular em pé; recurso nativo que dê ganho real entra com o caminho do navegador mantido (uma checagem de `nativo`). Migrar para nativo (Kotlin) foi avaliado e descartado: seria reescrever a interface inteira sem ganho que o jogador sinta nestes jogos
- Ações (desfazer, modo, ajudas do Milhão), teclados e barra de pesquisa logo abaixo do tabuleiro em todos os jogos, com o tabuleiro no alto; nada encostado na borda de baixo (pedidos de 30/11 e 04/12/2026: longe dos gestos do Android). Referência: Nonograma
- Categorias das perguntas pela definição do Quest (Mundo inclui história, política e religião; Sociedade inclui personalidades, costumes, negócios e gastronomia)
- Minas: 3 níveis (9×9/10, 16×16/40, 30×16/99, em pé 16×30 no celular na vertical) + personalizado (lados de 5 a 40)
- Campo Minado fica fora do padrão de gestos: tocar põe bandeira, segurar abre (confirmado em 30/11/2026)
- Gestos iguais nos jogos de grade: tocar faz a ação principal, segurar faz a secundária (marcar, descartar) e, sem soltar, arrastar repete a secundária nas casas por onde o dedo passa (`lib/jogo/gestos.ts`, `use:gestosGrade`). O arrasto fica preso à linha quando o normal é terminar uma linha (Nonograma, Sumplete); nos outros é livre. No Sudoku, arrastar sem dígito travado seleciona várias casas, em qualquer caminho
- Categorias (sem forçar número par): Lógica, Números, Mover e encaixar, Arcade, Palavras, Conhecimento e memória, Em grupo, Geografia, Paciência, Cartas e peças, Tabuleiro e dados
- Tela antes do jogo (04/12/2026): sempre Fácil, Médio e Difícil quando a escolha é de nível (Médio por padrão); outras opções (tamanho personalizado, regras) nos extras; jogos sem nível usam as próprias opções no mesmo seletor
- Teclado do sistema em tudo, menos no Termo e seus modos (o teclado do app pinta as letras usadas)
- Blocos: 9 × 9 com quadrados 3 × 3, blocos coloridos com a paleta `.ja-cor-N`, peças não giram
- Sem Pirâmide, TriPeaks, Golf, Sinuca e Jogo da Memória (saíram para focar no resto)
- Multiplayer, partida de 2: quando o host remove o outro, a partida acaba sem vencedor e ninguém pontua (`semVencedor`, decidido em 14/12/2026; antes quem ficava ganhava); quando o outro toca em "Sair da sala" no meio ou desiste, quem fica ganha por abandono e conta no placar da sala. Com 3 ou mais, a partida segue sem quem saiu (gancho `retirar` do `JogoMulti`; no Mentiroso ele perde os dados e a rodada recomeça, no General fica com os pontos e para de jogar); se sobra um, ele ganha (decidido em 02/12/2026)
- Multiplayer: Dado Mentiroso de 2 a 6 jogadores e General de 2 a 4 (decidido em 02/12/2026). Contra o computador (14/12/2026): Mentiroso com 1 a 5 computadores, General com 1 a 3
- Tempos do multiplayer (5 s, 15 s, 30 s) mantidos (14/12/2026). Gamão sem o cubo de dobra e Vinte e Um sem multiplayer, de vez
- Pedidos de 02/12/2026 (oitava rodada): placar da sala atrás de um botão; jogos do saguão em grid de ícones; Desistir (vitória do outro; com 3 ou mais, sai e a partida segue) e Propor empate (o outro aceita ou recusa; empate não dá vitória a ninguém) em toda partida multiplayer; tela de entrada dos jogos com computador ou vários jogadores em dois passos ("Contra o computador" → dificuldade; "Mais jogadores no mesmo aparelho" → quantidade; jogos só de 2 vão direto); "Perguntas por categoria" vira "Quiz"
- Cartas: artes do AssistenteTabuleiro (padrão CC0 de AustinGabriel; espanhol CC BY-SA 3.0 de gjenkins20, com as moedas de ouros redesenhadas), também nas paciências
- Truco: regra paulista com o baralho espanhol de 40 cartas (sem 8 e 9): vira uma carta e a manilha é a seguinte (4 5 6 7 10 11 12 1 2 3), naipes das manilhas paus > copas > espadas > ouros; até 12 pontos; 1 contra 1 e 2 contra 2. Carta coberta (14/12/2026): da segunda rodada em diante, joga-se uma carta virada para baixo, que não vale nada e fica escondida dos outros (botão Cobrir)
- Pôquer: Texas Hold'em sem limite, 2 a 8 jogadores, 1.000 fichas cada, blinds fixos 10/20, até alguém ficar com todas as fichas
- Vinte e Um: sem multiplayer por enquanto
- Quiz em grupo: rodadas escolhidas antes (curto 10, longo 20; em cada rodada cada jogador recebe uma pergunta na sua vez); na vez, responde ou passa; acerto +2, erro −1; passou, a pergunta vai para o próximo na ordem, que também pode responder ou passar; todos passaram, fica sem resposta; depois a vez segue normalmente

- Pedidos de 02/12/2026 (nona rodada): "Fechar sala" manda todos saírem (queda do host segue a sucessão); quem fecha o app ou fica 10 minutos parado sai da sala e para de reconectar; placar abre sozinho para todos no fim de cada partida; jogos com informação oculta (Truco, Pôquer, Dado Mentiroso, Batalha Naval) sem modo de passar o celular, só computador e multiplayer; tabuleiro à vista continua no mesmo aparelho; Impostor mantém o modo de passar o celular; Quem Sou Eu sem o modo Perguntas (de roda), só o Rápido; computador em todos os jogos que faltam (Go, Ludo e os novos)
- Sudoku "Sem vidas" (14/12/2026): modo tranquilo; os números diferentes da solução e os que quebram uma regra ficam em vermelho, sem custar vida nem travar
- Sudoku (02/12/2026): 3 vidas, o terceiro erro acaba a partida e desfazer não devolve a vida; erro pintado de vermelho e bloqueando novas jogadas até ser apagado ou desfeito (substitui a regra antiga de só sublinhar); botão de dica com a próxima jogada e o porquê; seleção com borda laranja e fundo cinza claro; números sempre em negrito, os do jogador só mudam de cor. Vidas só no Sudoku por enquanto
- Mahjong tradicional: regra de Hong Kong simplificada, 4 lugares (vazios com o computador), 144 peças, vence quem fecha 4 grupos e um par, pontuação simples. Peças de samoheen/mahjong-tiles (CC0), também no Mahjong Paciência
- Dominó: 2 a 4 (duplas com 4); quem bate soma os pontos que sobraram na mão dos outros, até 100; com 2 ou 3 compra do monte, com 4 sem compra
- Jogo da Velha (clássico e 3 × 3 tabuleiros) e Pontinhos: tabuleiro à vista (mesmo aparelho, rede e computador)

Decisões provisórias, a confirmar com o André:
- Arcade (14/12/2026; controles revistos em 15/12/2026): Cobrinha (Com e Sem paredes; controle Deslizar, padrão, ou Rodinha), Despenca (blocos que caem; nome próprio porque o do original é marca) e Quebra-Tijolos (o Pinball saiu na v0.30.1). Sempre o mesmo jogo, partida aleatória, sem níveis, fases, moedas ou desbloqueios (no Despenca a queda acelera a cada 10 linhas, que é o próprio desafio). Quebra-Tijolos: parede sorteada e espelhada, 3 vidas, limpar a parede vence; a raquete anda o quanto o dedo anda (movimento relativo), com uma faixa livre embaixo dela para o dedo, e a pausa fica no topo (também na Cobrinha e no Despenca). Despenca com Gestos (padrão, na área de jogo inteira) ou Botões (setas com repetição DAS 170 ms / ARR 50 ms).
- Forca: 6 erros em todos os níveis; Fácil até 8 letras com a primeira revelada, Difícil com 7 letras ou mais e sem o tema; a dois, 6 rodadas, desempate pelos erros
- Escada de Palavras: Fácil 4 letras e 3 a 4 trocas, Médio 4 letras e 5 a 6, Difícil 5 letras e 6 a 9
- Criptograma: 3 vidas; Slitherlink: 5 × 5, 7 × 7 e 10 × 10
- Gamão: vitória simples, gamão (2) e gamão duplo (3) só no texto do fim; Desfazer volta ao começo da vez
- Pife: ganha a partida quem bater 3 vezes; trinca com naipes diferentes, sequência do mesmo naipe com o Ás antes do 2 ou depois do Rei
- Canastra: partida até 1.500; valores 3 a 7 = 5, 8 a Rei = 10, Ás = 15, 2 = 10, curinga = 20; batida 100, sem morto −100; só sequências (sem trincas); na rede, quem sai faz a dupla perder
- Pontinhos: tamanhos de 3 × 3, 5 × 5 e 7 × 7 caixas (padrão 5 × 5)
- Ponto Certo (nome desde 15/12/2026; antes Termômetro, id `termometro` mantido) e Dois Eixos (14/12/2026): no mesmo aparelho, sempre Jogador 1 contra Jogador 2 (cada lado pode ser uma equipe), vezes alternadas, 6, 8 ou 10 rodadas; pontos 3, 2 e 1 (faixas 1-2-3-2-1 no Ponto Certo, que juntas são 15% da escala desde 15/12/2026; anéis no Dois Eixos, com 3/4 do raio de antes), também no multiplayer. Ponto Certo com a escala em pé à esquerda (+ em cima), botões à direita e palpite por linha-marcador arrastada (anda o quanto o dedo anda) e Confirmar. Pistas de Cor: área 3 × 3, casa exata 3 e as 8 em volta 1. De 1 a 10: o mestre arrasta os nomes; posição exata vale 2 para o jogador e 2 para o mestre, uma posição de diferença 1 para cada. Enigma Médio e as regras provisórias ficam como estão
- Cidade Dorme (14/12/2026, só multiplayer, 5 a 16): regras clássicas do Máfia e do Lobisomem; vilões (1 até 6 jogadores, 2 até 9, 3 até 12, 4 depois), detetive, anjo e cidadãos; de noite todos escolhem alguém na mesma tela por uns 30 s; de dia discussão com relógio (2, 3 ou 5 min) e votação no app; só o host avança, segurando o botão, e o celular dele narra (voz quando o aparelho tem); o resultado do detetive aparece só no celular dele; temas Assassino, Lobisomem e Bruxa
- Torre de Hanói: 4, 5 e 6 discos (personalizado de 3 a 8); tocar numa haste e depois na outra; vale terminar na haste do meio ou na da direita; faixa e fim com os movimentos e o mínimo (2ⁿ − 1), como no Desbloqueio; com desfazer
- Mahjong Paciência: três formações em pé, feitas para o celular (Pirâmide 80, Fortaleza 96, Torres 142), no lugar da Tartaruga clássica de 144 (miúda demais na vertical); dica e embaralhar sem limite (contados no fim)
- Mahjong: sem kong; partida de 4 mãos (cada um é o leste uma vez), vence quem somar mais; pontuação por itens simples (lista no Como jogar); na rede, o host escolhe o nível do computador dos lugares vazios
- Dominó: primeira mão sai com a maior carroça; trancou, ganha a mão quem tiver menos pontos e leva os dos adversários; com 3 na rede, quem sai fica de fora e as pedras dele voltam ao monte
- Minas sem desfazer; trocar de nível no meio descarta a partida sem contar derrota; números em cor neutra (sem as cores clássicas por número)
- "Tele" era o Sumplete: entrou no catálogo com esse nome (3×3 a 9×9, solução única)
- Termo usa verde (sucesso) e amarelo (aviso), como no jogo original, a pedido do André
- General: tabela "Seguida maior" (Seguida 40, Quadra 35, Full 30) como padrão e a clássica (Seguida 20, Full 30, Quadra 40) como opção; as fontes divergem
- Show do Milhão genérico entrou como "Rumo ao Milhão" (o nome do programa é marca). Regra do programa: parar a qualquer momento leva o acumulado; errar leva a metade (sem patamares garantidos). Seis ajudas, uma vez cada: pular (3 vezes), eliminar com dado de 4 lados (0 a 3 erradas), plateia, universitários (3 palpites, costumam concordar), assistente virtual (dá a resposta) e segunda chance (escolha do Claude). Dificuldade sobe de 1 a 5 a cada três perguntas
- Perguntas sobre o Brasil: geografia foi para Mundo (junto com as capitais do mundo) e presidentes para Sociedade
- Batalha Naval: frota 5, 4, 3, 3 e 2, sem encostar; posição escolhida à mão (ou sorteada); quem acerta atira de novo até errar
- Quem Sou Eu: dois modos, Rápido (cartas com tempo) e Perguntas (sem tempo, sim ou não; o app só sorteia). Só nomes, sem imagens (direitos e tamanho)
- Dado Mentiroso: modos com e sem coringa; contra o computador, quando a pessoa perde todos os dados o jogo acaba na hora
- Sudoku (layout de 28/11/2026): um teclado numa linha com modo Notas (Lig/Desl) no lugar dos dois teclados; regras como etiquetas com desenho e explicação; grade branca, e a linha, coluna e caixa da seleção num cinza neutro misturado (no tema claro o token `superficie` é quase branco e sumiria na grade branca)
- Charada: caju e goiaba viraram abacaxi e morango (têm emoji); segurar numa opção apaga a opção naquela casa
- Sudoku: só fica destacado o que foi escolhido (o número ou a nota); com dígito travado, arrastar aplica ou apaga; casas proibidas em cinza incluem as regras extras
- Nomes em português: Quiz (antes "Perguntas por Categoria"; chave interna `perguntas` mantida), Campo Minado, Rainhas (Queens), Conta Certa (Alvo), Separe as Cores (Water Sort), Desbloqueio (Rush Hour, só blocos), Quatro em Linha, Vinte e Um (Blackjack); jogos de geografia com nomes descritivos
- Cores de peças (Separe as Cores, Ludo, bolas da Sinuca, regiões das Rainhas): paleta de destaque definida só em `.ja-cor-N` no app.css, sempre com número ou forma; pedras de Go e tabuleiro de xadrez com preto e branco fixos (`--ja-preta`, `--ja-branca`)
- v0.27.0 (14/12/2026): Open Design 2.1.0 (fundo Ardósia e toque antes de navegar, com `data-od-navega` em tudo que troca de tela) e o Stop saiu do app (tela, núcleo, teste, `data/grupo/stop.json` e o ícone `stop-sign`): foi para o Assistente de Tabuleiro, onde faz mais sentido. Catálogo com 74 jogos.
- v0.27.1 (14/12/2026): Akari, destaque das paredes numeradas (`analisar(q, lampadas, marcas)`): vermelha (`paredesErradas`) com lâmpadas demais ou quando as vizinhas que ainda podem receber lâmpada (livres, apagadas e sem a marca de "sem lâmpada"; parede e borda não contam) são menos que as lâmpadas que faltam; verde (`paredesCertas`, cor de sucesso) com exatamente as lâmpadas certas, inclusive o 0 desde o começo. Atualiza a cada toque.
- v0.28.0 (14/12/2026): Sudoku, dica sempre explicada (pedido do André: nunca só "o número vai aqui"). Cada passo traz a técnica, `resumo` (como ela funciona, de `RESUMOS`) e a frase olhando o tabuleiro. Técnicas em `dicaSudoku`: apontamento, caixa-linha, regras extras sobre os candidatos (termômetro, Kropki, XV, killer, não consecutivo), par, par e trio escondidos, trio, quadra, X-wing, XY-wing, XYZ-wing, Swordfish, Jellyfish, cadeia X, cadeia XY e contradição (supõe um número, segue a propagação humana `propagarHumano` do `Solucionador`, que guarda o `rastro` e a `falha`; a cadeia é enxugada e vira dois passos, a suposição e o impossível). Ordem: número direto; clássicas em até 4 passos; uma suposição direta (casa de dois candidatos ou dígito com dois lugares) que cai em contradição; clássicas mais longas; sequência com contradições. O gerador chama `garantirLogica` no puzzle aceito: onde a dedução curta trava (`travaLogica`), devolve um número da solução, então todo puzzle gerado sai só com essas técnicas (Killer e Kropki do Difícil ganham uns 4 números). "Tentativa" só aparece em partida antiga. Termômetro sem o bulbo, com "−" na ponta azul e "+" na vermelha; a raiz virou `.ja-termometro`, porque a `.ja-termo` é do jogo Termo e o estilo do Termômetro desmontava a grade dele desde a v0.26.0.
- v0.29.0 (14/12/2026), decisões do André sobre a lista de itens em aberto: Sudoku gera no Difícil em todas as combinações possíveis (busca da solução com recomeços, sem a conferência de unicidade repetida no fim, e volta à tentativa anterior quando o tempo acaba); as três combinações sem solução são avisadas na tela de regras; regra nova Palíndromo (linha roxa, pares espelhados iguais, com dica); "Sem vidas" marca também os números errados. Truco com carta coberta. Mentiroso e General contra 1 a 5 e 1 a 3 computadores. Remover o adversário numa partida de 2 acaba sem vencedor. Termômetro e Dois Eixos 1 contra 1 com pontos 3, 2 e 1; Pistas de Cor 3 e 1; De 1 a 10 com arrasto e pontos por proximidade. Categoria nova Arcade (Cobrinha, Despenca, Quebra-Tijolos sem níveis e Pinball) e jogo novo Cidade Dorme (multiplayer). CI: segunda tentativa no deploy do Pages e testes com limite de 30 s (o teste do Mahjong estourava os 5 s no runner). Catálogo com 77 jogos.
- v0.30.0 (15/12/2026), pedido do André: Pinball liso (60 quadros com a CPU 6× mais lenta no navegador, antes 30) e com visual novo; Quebra-Tijolos com faixa para o dedo e movimento relativo; Cobrinha e Despenca com dois esquemas de controle cada e pausa no topo; Cobrinha Sem paredes. "Mudar opções" no fim volta sempre à tela inicial do jogo (antes, nos jogos de um modo só, só reiniciava). Termômetro virou Ponto Certo, em pé, com régua e área de pontos de 15%. Dois Eixos sem o ponto branco e com anéis menores. "Como jogar" centralizado. Linha do Tempo com o mais recente em cima, cartões compactos, rolagem mais rápida perto das bordas, o intervalo de anos durante o arrasto, banco de 146 para 457 acontecimentos e os das últimas partidas no fim do baralho. Quiz com os cartões de categoria da tela inicial. Recordes saíram da aba Mais e ficam nas estatísticas de cada jogo; as partidas de antes do histórico detalhado contam nos totais, não nos gráficos (`juntarTotais`).
- v0.30.1 (15/12/2026): o Pinball saiu (tela, núcleo, teste, ícone `pinball-flipper` e estilos), a pedido do André, porque ainda estava ruim; foi para as ideias para depois. Catálogo com 76 jogos. Depois desta versão o Minijogos fica parado por um tempo: não mexer sem pedido do André.
- v0.31.0 (22/12/2026, pedido do André). Open Design 2.2.0 (cor secundária na Aparência). Charada: a dica à vista é guardada pelo número (`dicaVisivel`/`passarDicaFila` no núcleo); cumprida, fica na tela com o ✓ verde até o jogador passar, e voltar vai para a anterior a ela; as outras cumpridas saem na hora. Ação `use:segurar` reescrita (`{ toque, segurar }`): decide também o toque simples, tolera deslize de até 28 px e soltada de até 220 ms depois de 160 ms segurando (o tempo pausa e continua); opções da célula ampliada maiores. Separe as Cores: cada tubo num botão que cobre o vão entre os tubos e a folga de cima, jogada no `pointerdown`. Estatísticas abrem segurando o cartão 1,2 s (antes 2 s). Sudoku mais difícil em todos os níveis: `medirSudoku` (técnica mais simples que anda; apontamento, caixa-linha, par e par escondido valem 1 ponto por volta, suposição que leva ao impossível vale 4), faixas em `FAIXAS_SUDOKU` (Fácil 1 a 4 sem suposição, Médio 8 a 15 com 1 a 3 suposições, Difícil 18+ com 3+), gerador tenta grades novas até cair na faixa e fica com a mais perto no fim do prazo. Akari: a simetria de rotação das paredes é intencional (como nos jornais), não foi mexida. Três tipos de jogo nas estatísticas e no fim (`lib/tipos-jogo.ts`): resultado (como antes), pontos (partidas e melhor pontuação, fim "Você fez X pontos") e tempo (concluídas e melhor tempo, desistir não conta, fim "Concluído"). Testes do app web com Vitest (`apps/web/vitest.config.ts`).
