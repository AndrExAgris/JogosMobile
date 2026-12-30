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
| UI | Design system **Open Design 2**, do repositório [AndrExAgris/OpenDesign](https://github.com/AndrExAgris/OpenDesign). Sem Ionic, sem outro kit de componentes |
| Android | Capacitor 9 (minSdk 26, compileSdk 37, target SDK 36: o 37 pediria permissão de rede local). APK universal, sem divisão por ABI |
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
| Capacitor 9 | minSdk 26 (Android 8), target SDK 36 |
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

Já entraram depois da v1: Torre de Hanói, Nonograma, Charada de Einstein, Apague as Luzes, Batalha Naval, Sequência de Cores, Rumo ao Milhão, Quem Sou Eu, 2048, Blocos, Truco, Pôquer, Mahjong, Dominó, Jogo da Velha, Pontinhos, Quebra-Tijolos, Forca, Escada de Palavras, Criptograma, Slitherlink, Gamão, Pife, Canastra, Ponto Certo (antes Termômetro), Dois Eixos, Pistas de Cor, De 1 a 10, Linha do Tempo, Conexões, Cobrinha, Despenca, Cidade Dorme e Caça-palavras (22/12/2026: tema sorteado entre animais, comidas, objetos, lugares, profissões, esportes, personagens e países; dificuldade revista no mesmo dia: Fácil 9 × 9 com 7 palavras para a direita, para baixo e na diagonal descendo, Médio 11 × 11 com 10 e também de trás para a frente, Difícil 12 × 12 com 13 nas 8 direções e iscas; mínimos de cruzamentos, diagonais e palavras ao contrário em `NIVEIS_CACA`; nenhuma outra palavra do tema aparece por acaso). Saíram da lista de ideias, a pedido do André: Pinball (22/12/2026), e, em 14/12/2026, os de lógica sugeridos (Kakuro, KenKen, Takuzu, Futoshiki, Nurikabe, Hitori, 24, Sokoban), Soletra, Mapa mudo, Copas, Farkle, Gomoku, Jogo da velha supremo, Stockfish no xadrez, War, bubble shooter, jogos do tipo Candy Crush e Contexto. **Rodada de 25/12/2026 (0.36.0), a pedido do André:** entraram Problemas de Xadrez, Mancala, 15 Deslizante, Grade de Países e Código da Cor (Mancala e o 15 tinham saído da lista e voltaram); Capitais do Mundo e Descobre Bandeiras viraram um jogo só, Capitais e Bandeiras; saiu a Cifra de César.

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

Revisão geral para publicar feita em 22/12/2026 (v0.32.0; tag `pre-limpeza` marca o ponto de antes), a segunda rodada no mesmo dia (v0.33.0: Svelte 5.63 sem sintaxe obsoleta, Caça-palavras, Conexões revisto, vários jogadores num aparelho e computador na sala, Vitest 5 e Capacitor 9) e a terceira (v0.34.0: Caça-palavras e Conexões mais difíceis, quebra de linha pela largura da tela, mesa nos jogos a dois de informação aberta, níveis fáceis revistos e textos que saíam da tela no A24). O histórico rodada por rodada está nos commits e nas notas dos releases.

Sessão autônoma de melhorias em 24/12/2026 (v0.35.0; tag `pre-melhorias` marca o ponto de antes): melhorias em todos os jogos. O detalhe está nos commits e nas notas do release.

Rodada de 25/12/2026 (v0.36.0; tag local `antes-rodada-dez-2026` marca o ponto de antes): cinco jogos novos, variantes do Truco e da Canastra, Capitais e Bandeiras num jogo só, prévia antes do jogo e lista de salas na mesma rede. Fontes das regras: Truco gaudério, regulamento do Truco Cego da CBTG e pagat.com/put/truco_ar.html; Buraco fechado, jogosdorei.com.br e pagat.com/rummy/buraco.html; Mancala, verbete Kalah da Wikipédia.

Rodada de 30/12/2026 (v0.38.0; tag `pre-repaginada` marca o ponto de antes): Rainhas, Akari e Sudoku revistos, perguntas do OpenTriviaQA e do Open Trivia DB terminadas (8.110 no banco) e dez ciclos de crítica e melhoria, um commit por ciclo.

- Partida guardada: "Continuar partida" é o botão principal e começar outra pede confirmação a partir de 10 s de jogo (menos na Charada, que guarda o jogo anterior).
- Quiz e Milhão: as perguntas já vistas ficam em `ja-perguntas-vistas` (localStorage, marcas curtas, até 4.000) e só voltam quando as novas da categoria ou do nível acabam. A sala do multiplayer não usa essa lista.
- Catálogo: 80 jogos em 11 categorias, mais De 1 a 10 e Cidade Dorme só no multiplayer. Registro em `apps/web/src/jogos/registro.ts`.
- Jogos unidos (25/12/2026): `apps/web/src/lib/jogos-unidos.ts`. O id do catálogo é `capitais`; cada modo guarda partida e estatísticas na chave de sempre (`capitais` e `descobre-bandeiras`), sem migração, e os ids antigos em favoritos, recentes e links são trocados na leitura.
- Problemas de Xadrez: `data/xadrez/problemas.txt` (4.500, CC0, gerado por `tools/dados/problemas-xadrez.mjs`). O primeiro lance é do adversário; qualquer mate resolve.
- Salas na mesma rede Wi-Fi: plugin `AnuncioSalaPlugin` (NSD, `_minijogos._tcp`), `lib/multi/perto.ts` e `lerAnuncio` em `packages/multi/src/convite.ts`. O anúncio leva apelido, código, IP e porta; na rede criada pelo host não há anúncio, e o QR segue necessário. Sem permissão nova.
- Site de testes: https://andrexagris.github.io/JogosMobile/ (GitHub Pages, push na main). APK: tag `vX.Y.Z` → `.github/workflows/release.yml` (versionCode = X·10000 + Y·100 + Z), assinado com os secrets do repositório, R8 ligado.
- `cap sync` e `make apk` precisam do Node 24 (o Capacitor 9 CLI recusa versões anteriores).

Peças importantes do código:

- Infra dos jogos em `apps/web/src/lib/jogo/`: `Sessao` (fases, desfazer, partida salva no IndexedDB ao mudar e ao ir para o fundo, `terminarEm` para o fim com espera e `fim` para terminar a partida salva já acabada, opções `venceu`, `manter`, `guardarUltimo`), `Casca` (faixa, escolha, fim, rodapé), `Escolha`, `Fim`, `Jogadores`, `Status`, teclados (`TecladoLetras` só no Termo; `CampoTeclado` e `EntradaLetras` com o teclado do sistema), gestos (`gestos.ts`, anexo `segurar` em `segurar.ts`) e computador (`computador.svelte.ts`).
- Geradores e computador em Web Worker (`gerar.ts`, `trabalhador.ts`): filas `tela`, `reserva` e `ia`, prazo por pedido (30 s na tela), worker recriado ao estourar e pedido refeito uma vez com outra semente.
- Armazenamento (`lib/armazenamento.ts`): IndexedDB `jogos-abertos`, versão 1, lojas `partidas`, `estatisticas` (inclui `historico:<jogo>`) e `preferencias`; exportar e importar em `.json`. Mudar lojas exige subir a versão com migração que preserve os dados.
- Estatísticas por tipo de jogo (`lib/tipos-jogo.ts`): resultado, pontos ou tempo.
- Multiplayer local: lógica pura em `packages/multi` (contrato `JogoMulti`, `Host` com autoridade, sucessão e placar, `Cliente`, testes com bots e quedas; tempos em `tempos.ts`); no app, `lib/multi/` e `telas/multi/`; no APK, plugins Kotlin em `apps/web/android/.../sala/` (`ServidorSalaPlugin` com Java-WebSocket, `RedeSalaPlugin` com LocalOnlyHotspot e WifiNetworkSpecifier, `AparelhoSalaPlugin` e o serviço `SalaServico`). Host de teste no computador: `pnpm --filter @ja/multi host-teste [jogo] [robôs extras] [mínimo para começar]`. Vários jogadores num aparelho (22/12/2026): membros com `dono` (jogam pelo celular do dono, que age pelo lugar da vez) e lugares com o computador (`computador` com o nível; só o host põe; o host pede o lance ao Web Worker pelo `pensar`). Jogos com algo escondido levam `oculto: true` e não começam com jogador a mais; o computador só entra nos jogos com o gancho `computador` (os 10 de tabuleiro com IA no núcleo). Protocolo 2.
- Sudoku: dica sempre explicada (`dicaSudoku`, técnicas em `RESUMOS`), dificuldade por `medirSudoku` e faixas em `FAIXAS_SUDOKU`; o gerador chama `garantirLogica`, então toda dica sai sem tentativa (a "Tentativa" fica só para busca que estoura o prazo).
- Conexões (22/12/2026): `tools/dados/conexoes.mjs` só aceita quebra-cabeça com um par de categorias parecidas (dividem 2 ou mais palavras nas listas, e 2 ou mais das 16 caberiam na outra) e 3 ou mais armadilhas, sempre com solução única; os testes conferem pelas listas de `categorias.txt`.
- Dicas (24/12/2026): marcam a casa e dizem o que fazer, sem jogar pela pessoa. `DicaPedida` e `proximaDica` (`lib/jogo/dicaCasas.svelte.ts`) valem só para a posição em que foram pedidas; Akari, Tendas, Rainhas, Pontes e Ligue guardam a `solucao` na quebra (partidas de versões anteriores ficam sem o botão). FreeCell usa o resolvedor de `@ja/nucleo-cartas/freecell-dica`, no worker, e guarda o caminho inteiro para as dicas não se contradizerem.
- Peças arrastáveis nos tabuleiros: `lib/jogo/arrastarPeca.ts` (Xadrez e Damas), junto do `deslizarPecas`.
- Jogos fora da `Sessao` guardam a partida com `lib/jogo/guardada.svelte.ts`.
- Charada: dificuldade por `medirDificuldade` e `FAIXAS`, reserva de partidas prontas (`charada-reserva-v4`).

- Banco de conhecimento em SQLite (decidido com o André em 28/11/2026, licença CC BY-SA 4.0 para o arquivo todo; 6 categorias mantidas): `tools/dados/montar.mjs` gera `data/conhecimento/banco.sqlite` (não vai para o git; o `pnpm install` gera, inclusive no CI) com as tabelas `perguntas` (todas, com a fonte), `quiz`, `milhao`, `cruzadas` e `fontes`. O app lê com o sql.js (`apps/web/src/lib/banco.ts`); os núcleos recebem a lista pronta. Fontes: modelos do Wikidata (`tools/dados/gerado/wikidata.json`, refeito por `node tools/dados/wikidata.mjs`, que usa o cache em `tools/dados/.cache`), escritas à mão (`tools/dados/curadas/*.txt`, formato `nota|pergunta|certa|errada|errada|errada|dica de cruzada`, `@tema` por bloco), perguntas com imagem (`banco.mjs`) e traduções (`tools/dados/traducoes/*.txt`, formato `id|nota|pergunta|certa|errada|errada|errada|dica`, com `@categoria` e `@tema`; recusadas em `recusadas.txt`).
- Traduções: Open Trivia DB (1.039 no banco) e OpenTriviaQA (3.572) terminados em 30/12/2026; o resto foi recusado (americano, nicho, depende do inglês, repetido; em filmes e música, antes por um filtro automático de fama). Se as fontes ganharem perguntas novas: `git clone https://github.com/uberspot/OpenTriviaQA tools/dados/.cache/fontes/OpenTriviaQA`, `node tools/dados/fontes/baixar-opentdb.mjs`, `pendentes.mjs resumo` e `pendentes.mjs otqa <categoria> 100`. Total: 8.110 perguntas. Tema novo nos arquivos de tradução: conferir se já existe com outro nome (`TEMAS` em `nucleo-trivia/perguntas`), senão o assunto ganha peso em dobro no sorteio. O André aponta erros de tradução jogando; corrigir direto no `.txt` (procurar pelo texto).
- Perguntas (30/11/2026): categorias pela definição do jogo Quest (Grow), que deu nome às 6: Mundo = história geral, geografia geral, fenômenos naturais, política, economia, turismo e religião; Sociedade = personalidades, celebridades, costumes, curiosidades, negócios, moda e gastronomia; Variedades = todas misturadas. A categoria final sai do tipo em `categoriaFinal` (`tools/dados/banco.mjs`), sem mexer nos arquivos. Sorteio por família de tipo (países, bandeiras, história antiga, século XX, filmes...; `familia` em `nucleo-trivia/perguntas`), com peso pelo logaritmo do tamanho e penalidade forte para o tipo e a família que saíram há pouco (teste: em 12 perguntas nenhum tipo sai mais de 3 vezes). Traduzidos do OpenTriviaQA: história, pessoas, religião, humanidades, mundo e passatempos (cerca de 400); escritas à mão 70 perguntas brasileiras regionais (folclore por região, comidas típicas, revoltas e fatos históricos). Critério novo do André: pode ter cultura britânica ou americana conhecida no mundo todo (Doctor Who, Sherlock, Monty Python, Hollywood) e fatos históricos relevantes (Pearl Harbor); nada de curiosidade local de um estado americano; do Brasil pode ser regional.

## Em aberto

- TypeScript 7: o `typescript-eslint` 8.79 (o mais novo em 30/12/2026) ainda não aceita (só até 6.0) e o lint se recusa a rodar. Atualizar quando ele aceitar; o svelte-check vai pedir o `@sveltejs/ts-content-mapper` e o `contentMappers` no tsconfig, e o Ponto Certo precisa passar o snippet `acoes` por dentro do `<Termometro>`.

## Decisões tomadas com o André

- Android primeiro (05/12/2026): o alvo principal é o app; o site continua no ar (GitHub Pages, de graça, e é onde o Claude testa com Playwright), mas não precisa ficar perfeito no desktop. Projetar para o celular em pé; recurso nativo que dê ganho real entra com o caminho do navegador mantido (uma checagem de `nativo`). Migrar para nativo (Kotlin) foi avaliado e descartado: seria reescrever a interface inteira sem ganho que o jogador sinta nestes jogos
- Ações (desfazer, modo, ajudas do Milhão), teclados e barra de pesquisa logo abaixo do tabuleiro em todos os jogos, com o tabuleiro no alto; nada encostado na borda de baixo (pedidos de 30/11 e 04/12/2026: longe dos gestos do Android). Referência: Nonograma
- Categorias das perguntas pela definição do Quest (Mundo inclui história, política e religião; Sociedade inclui personalidades, costumes, negócios e gastronomia)
- Minas: 3 níveis (9×9/10, 16×16/40, 30×16/99, em pé 16×30 no celular na vertical) + personalizado (lados de 5 a 40)
- Campo Minado fica fora do padrão de gestos: tocar põe bandeira, segurar abre (confirmado em 30/11/2026)
- Rainhas segue o padrão dos gestos (30/12/2026; os controles de 26/12/2026, tocar para X e segurar para coroa, foram desfeitos a pedido do André): tocar põe a coroa (na coroa, vira X; no X, limpa), segurar marca X e, arrastando, marca as casas do caminho. Ajuda opcional "X automático" nas Opções, desligada por padrão: a coroa posta marca linha, coluna, região e vizinhas; tirada a coroa, saem só os X automáticos que nenhuma outra sustenta (`tocarRainhas` em `nucleo-grade/rainhas`)
- Akari (30/12/2026): casa iluminada em laranja com transparência (40% sobre o fundo), nunca sólida
- Sudoku (30/12/2026): número já escrito nunca é trocado direto; antes é preciso tirar (mesmo dígito, Apagar ou Desfazer), com o teclado, com o dígito travado e com várias casas (`efeitoDoNumero`). "Escrever | Anotar" num seletor em cima dos dígitos; dígito escolhido na cor secundária, travado em laranja com cadeado; a última casa tocada tem contorno (tracejado anotando)
- Gestos iguais nos outros jogos de grade: tocar faz a ação principal, segurar faz a secundária (marcar, descartar) e, sem soltar, arrastar repete a secundária nas casas por onde o dedo passa (`lib/jogo/gestos.ts`, anexo `{@attach gestosGrade(...)}`). O arrasto fica preso à linha quando o normal é terminar uma linha (Nonograma, Sumplete); nos outros é livre. No Sudoku, arrastar sem dígito travado seleciona várias casas, em qualquer caminho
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
- Truco: três variantes desde 25/12/2026 (`VARIANTES` em `nucleo-cartas/truco`; estado sem `variante` = paulista). Mineiro: sem vira, manilhas fixas (4 de paus, 7 de copas, Ás de espadas, 7 de ouros), mão 2, pedidos 4, 6, 10 e 12 (truco, seis, dez e doze; era 4, 8, 10 e 12 até 26/12/2026), mão de dez e mão de ferro. Gaudério: regulamento do truco cego da CBTG, a 24, com envido e flor (o canto se resolve antes do truco), sem carta coberta. Desde 26/12/2026 completo na flor: cada adversário responde ("é boa", flor também, contraflor, me achico), quem cantou primeiro ainda pode aumentar, flor escondida e "peço flor" (3 tentos mais os do truco; à toa, 1 para o outro) e, no 1 contra 1, os valores do jogo de testa (falta envido e contraflor e o resto valem 6). Paulista: regra paulista com o baralho espanhol de 40 cartas (sem 8 e 9): vira uma carta e a manilha é a seguinte (4 5 6 7 10 11 12 1 2 3), naipes das manilhas paus > copas > espadas > ouros; até 12 pontos; 1 contra 1 e 2 contra 2. Carta coberta (14/12/2026): da segunda rodada em diante, joga-se uma carta virada para baixo, que não vale nada e fica escondida dos outros (botão Cobrir)
- Pôquer: Texas Hold'em sem limite, 2 a 8 jogadores, 1.000 fichas cada, blinds fixos 10/20, até alguém ficar com todas as fichas
- Vinte e Um: sem multiplayer por enquanto
- Quiz em grupo: rodadas escolhidas antes (curto 10, longo 20; em cada rodada cada jogador recebe uma pergunta na sua vez); na vez, responde ou passa; acerto +2, erro −1; passou, a pergunta vai para o próximo na ordem, que também pode responder ou passar; todos passaram, fica sem resposta; depois a vez segue normalmente
- Pedidos de 02/12/2026 (nona rodada): "Fechar sala" manda todos saírem (queda do host segue a sucessão); quem fecha o app ou fica 10 minutos parado sai da sala e para de reconectar; placar abre sozinho para todos no fim de cada partida; jogos com informação oculta (Truco, Pôquer, Dado Mentiroso, Batalha Naval) sem modo de passar o celular, só computador e multiplayer; tabuleiro à vista continua no mesmo aparelho; Impostor mantém o modo de passar o celular; Quem Sou Eu sem o modo Perguntas (de roda), só o Rápido; computador em todos os jogos que faltam (Go, Ludo e os novos)
- Sudoku "Sem vidas" (14/12/2026): modo tranquilo; os números diferentes da solução e os que quebram uma regra ficam em vermelho, sem custar vida nem travar
- Sudoku (02/12/2026): 3 vidas, o terceiro erro acaba a partida e desfazer não devolve a vida; erro pintado de vermelho e bloqueando novas jogadas até ser apagado ou desfeito (substitui a regra antiga de só sublinhar); botão de dica com a próxima jogada e o porquê; seleção com borda laranja e fundo cinza claro; números sempre em negrito, os do jogador só mudam de cor. Vidas só no Sudoku por enquanto
- Mahjong tradicional: regra de Hong Kong simplificada, 4 lugares (vazios com o computador), 144 peças, vence quem fecha 4 grupos e um par, pontuação simples. Peças de samoheen/mahjong-tiles (CC0), também no Mahjong Paciência
- Dominó: 2 a 4 (duplas com 4); quem bate soma os pontos que sobraram na mão dos outros, até 100; com 2 ou 3 compra do monte, com 4 sem compra
- Jogo da Velha (clássico e 3 × 3 tabuleiros) e Pontinhos: tabuleiro à vista (mesmo aparelho, rede e computador)
- Jogos locais de 2 ou mais (22/12/2026): informação aberta (Xadrez, Damas, Quatro em Linha, Reversi, Jogo da Velha, Pontinhos, Trilha, Go, Ur, Ludo) usam a mesa (`lib/jogo/Mesa.svelte`): celular deitado, tabuleiro parado (nunca gira a cada jogada) e cada lado da tela virado para quem senta ali, com nome, vez, pontos ou peças, aviso, Desfazer e os botões da vez; no Ludo senta em cima quem tem a base em cima. Informação escondida (Forca a dois, Impostor, Mímica, Ponto Certo, Dois Eixos, Pistas de Cor, Quem Sou Eu) continua passando o celular com a tela de passar escondendo o segredo. Quiz e General (sem segredo, mas a tela inteira é do jogador da vez) continuam passando a vez
- Arcade (14/12/2026; controles revistos em 15/12/2026): Cobrinha (Com e Sem paredes; controle Deslizar, padrão, ou Rodinha), Despenca (blocos que caem; nome próprio porque o do original é marca) e Quebra-Tijolos (o Pinball saiu na v0.30.1). Sempre o mesmo jogo, partida aleatória, sem níveis, fases, moedas ou desbloqueios (no Despenca a queda acelera a cada 10 linhas, que é o próprio desafio). Quebra-Tijolos: parede sorteada e espelhada, 3 vidas, limpar a parede vence; a raquete anda o quanto o dedo anda (movimento relativo), com uma faixa livre embaixo dela para o dedo, e a pausa fica no topo (também na Cobrinha e no Despenca). Despenca com Gestos (padrão, na área de jogo inteira) ou Botões (setas com repetição DAS 170 ms / ARR 50 ms).
- Forca: 6 erros em todos os níveis; Fácil até 8 letras com a primeira revelada, Difícil com 7 letras ou mais e sem o tema; a dois, 6 rodadas, desempate pelos erros
- Escada de Palavras: Fácil 4 letras e 3 a 4 trocas, Médio 4 letras e 5 a 6, Difícil 5 letras e 6 a 9
- Criptograma: 3 vidas; Slitherlink: 5 × 5, 7 × 7 e 10 × 10
- Gamão: vitória simples, gamão (2) e gamão duplo (3) só no texto do fim; Desfazer volta ao começo da vez
- Pife: ganha a partida quem bater 3 vezes; trinca com naipes diferentes, sequência do mesmo naipe com o Ás antes do 2 ou depois do Rei
- Canastra: partida até 1.500; valores 3 a 7 = 5, 8 a Rei = 10, Ás = 15, 2 = 10, curinga = 20; batida 100, sem morto −100; buraco aberto só com sequências (sem trincas) e lixo livre; buraco fechado (25/12/2026, `fechado` no estado) com trincas, lixo só com a carta de cima usada na hora e batida com qualquer canastra; na rede, quem sai faz a dupla perder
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
