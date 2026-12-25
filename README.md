# Minijogos

Coleção de minijogos simples e conhecidos (Sudoku, Campo Minado, paciência, Truco, xadrez...), em português do Brasil, com um visual único. Dá para jogar sozinho, contra o computador, com outras pessoas no mesmo celular ou cada um no seu, pela rede local. É um app Android que funciona totalmente sem internet.

## Quem fez

- **Idealização e design: André** ([AndrExAgris](https://github.com/AndrExAgris)). Ele escolhe os jogos, desenha como cada um deve ficar e funcionar, joga nos celulares e aponta o que mudar.
- **Programação: [Claude Code](https://claude.com/claude-code)**, o assistente de programação da Anthropic. Ele escreve o código a partir das ideias, das decisões e dos testes do André.

O projeto é **código aberto**, sob a licença [GPL-3.0](LICENSE): qualquer pessoa pode ler, estudar, alterar e redistribuir o código nos termos da licença. Os créditos de terceiros (cartas, ícones, bancos de dados, bibliotecas) estão em [CREDITS.md](CREDITS.md) e na tela **Sobre** do app.

## Instalar no Android pelo Obtainium

1. Instale o [Obtainium](https://github.com/ImranR98/Obtainium) no celular.
2. Toque em **Adicionar app** e cole `https://github.com/AndrExAgris/JogosMobile`.
3. Confirme. O Obtainium baixa o `.apk` do último release (`minijogos-vX.Y.Z.apk`) e avisa quando sair versão nova.

Requer Android 8.0 ou mais novo.

## Jogos

80 jogos (mais o De 1 a 10 e a Cidade Dorme, só no multiplayer), em 11 categorias (Lógica, Números, Mover e encaixar, Arcade, Palavras, Conhecimento e memória, Em grupo, Geografia, Paciência, Cartas e peças, Tabuleiro e dados). Os dez principais:

1. **Sudoku**, clássico ou com regras combinadas (killer, termômetro, Kropki, XV, anti-cavalo e outras), com dica que explica a próxima jogada.
2. **Campo Minado**, sem chute: todo tabuleiro tem solução lógica.
3. **Termo**, com Dueto e Quarteto.
4. **Palavras Cruzadas**, geradas na hora, com dicas em português.
5. **Quiz**, com mais de 5 mil perguntas em seis categorias, sozinho ou em grupo.
6. **Paciência** (Klondike), além de Spider, FreeCell e Mahjong Paciência.
7. **Truco** paulista, mineiro ou gaudério (com envido e flor), contra o computador ou em rede.
8. **Canastra** em duplas, com buraco aberto ou fechado, e **Pife**, contra o computador ou em rede.
9. **Xadrez**, contra o computador, no mesmo aparelho ou em rede, e 4.500 **Problemas de Xadrez**.
10. **Dominó**, de 2 a 4, com duplas.

E mais, entre eles:

- **Lógica e números:** Nonograma, Charada de Einstein, Akari, Tendas, Pontes, Rainhas, Slitherlink, Sumplete, Código da Cor, 2048, Blocos.
- **Palavras:** Forca (sozinho ou a dois), Escada de Palavras, Criptograma, Roda de Letras.
- **Arcade:** Cobrinha, Despenca (blocos que caem) e Quebra-Tijolos.
- **Mover e encaixar:** Torre de Hanói, Resta Um, 15 Deslizante, Separe as Cores (com símbolos opcionais para quem não distingue bem as cores).
- **Conhecimento:** Quem Quer Ter um Milhão, Adivinhe o Filme e sete jogos de geografia, entre eles Grade de Países, País pela Distância e Capitais e Bandeiras.
- **Em grupo:** Impostor, Quem Sou Eu, Mímica e Desenho.
- **Cartas e tabuleiro:** Pôquer (Texas Hold'em e Fechado), Mahjong, Gamão, Go, Damas, Mancala, Ludo, Batalha Naval, General, Dado Mentiroso.

Contra o computador (fácil, médio e difícil) em quase todos os jogos para dois ou mais. O computador é próprio do projeto (minimax com poda alfa-beta num Web Worker nos jogos de tabuleiro; regras e simulação nas cartas), sem motor externo.

Multiplayer local, cada um no seu celular, na mesma rede Wi-Fi (as salas abertas aparecem numa lista, e o QR continua) ou numa rede criada pelo host, sem internet: tabuleiros, cartas (Truco, Canastra, Pife, Pôquer, Mahjong, Dominó), dados, Quiz, Impostor e Cidade Dorme.

## Bancos de dados

Montados por scripts em `tools/dados/` a partir de fontes abertas; o resultado fica em `data/`, com a licença de cada fonte ao lado:

```sh
node tools/dados/paises.mjs     # data/paises: mledoze/countries (ODbL), Wikidata, Natural Earth
node tools/dados/palavras.mjs   # data/palavras: pythonprobr/palavras, AOSP LatinIME, Wikcionário
node tools/dados/wikidata.mjs   # data/conhecimento/filmes.json e tools/dados/gerado/wikidata.json (perguntas de modelo)
node tools/dados/montar.mjs     # data/conhecimento/banco.sqlite (o pnpm install já roda)
zstd -dc lichess_db_puzzle.csv.zst | node tools/dados/problemas-xadrez.mjs  # data/xadrez: recorte do banco do Lichess (CC0)
node tools/dados/dificuldade.mjs  # nota de dificuldade (1 a 5) das perguntas, usada no Quem Quer Ter um Milhão
```

As cartas do Quem Sou Eu (`data/quem-sou-eu/`) foram escritas para o projeto.

## Desenvolvimento

Precisa de Node 20.19 ou mais novo (22 recomendado) e do pnpm, que vem com o Node pelo corepack (`corepack enable`).

```sh
make dev         # servidor de desenvolvimento
make test        # testes dos núcleos (Vitest)
make lint        # ESLint
make typecheck   # TypeScript e svelte-check
make build       # build web em apps/web/dist (base do APK e da versão de testes)
make apk         # APK de debug (precisa do Android SDK e do Node 24)
```

Estrutura:

```text
apps/web/              app Svelte + Vite (PWA) e projeto Android do Capacitor (android/)
packages/contrato/     tipos comuns dos jogos e gerador aleatório com semente
packages/ui/           Open Design 2 (cópia em open-design/), ícones e peças de xadrez
packages/nucleo-*/     lógica pura de cada família de jogos (grade, cartas, dados, palavras, trivia, tabuleiro, estado, números, ação)
packages/geo/          países, mapas e bandeiras
packages/multi/        multiplayer local: host, cliente, mensagens e regras de rede de cada jogo
tools/dados/           scripts que montam os bancos de data/
tools/icones/          ícones do app e dos jogos (game-icons.net e desenhos próprios)
tools/como-jogar/      captura as imagens de exemplo do "Como jogar"
```

Cada jogo tem um núcleo de lógica pura (regras, gerador, solucionador e testes), separado da interface. Geradores lentos (Sudoku com regras, Nonograma, Charada) e o computador rodam num Web Worker.

## Design system

O visual vem do **Open Design 2** (versão exata em `OPEN-DESIGN-VERSAO`), do repositório [AndrExAgris/OpenDesign](https://github.com/AndrExAgris/OpenDesign) (GPL-3.0). A pasta `packages/ui/open-design/` é uma cópia feita pelo instalador de lá (tokens, componentes CSS, script de preferências e fontes); o arquivo `OPEN-DESIGN.md` dentro dela registra a versão, a tag, o commit e o hash de cada arquivo. Não edite a cópia: mude no OpenDesign, publique uma tag nova e atualize, na raiz do OpenDesign, com:

```sh
python3 ferramentas/instalar.py web ../JogosMobile/packages/ui/open-design
```

O que é só deste app (tabuleiros, peças, cartas, teclados, a mesa de feltro e as artes dos jogos) fica em `apps/web/src/app.css` e nos componentes, com prefixo `ja-`.

## Publicação

- **APK:** uma tag `vX.Y.Z` gera o APK assinado e anexa ao release como `minijogos-vX.Y.Z.apk` (`.github/workflows/release.yml`). A chave de assinatura fica nos secrets do repositório e num backup fora dele; sem a mesma chave, o Android não aceita a atualização.
- **Versão de testes:** cada push na `main` publica uma versão web no GitHub Pages (`.github/workflows/pages.yml`), usada para testar no navegador. O alvo do projeto é o app Android.

## Progresso

Partidas em andamento, estatísticas e recordes ficam no aparelho. Em **Mais → Exportar progresso** dá para salvar tudo num arquivo `.json` e, em outro aparelho, usar **Importar progresso**.
