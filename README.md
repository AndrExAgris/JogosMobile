# Minijogos

Coleção de minijogos simples e conhecidos (Minas, Sudoku, paciência, xadrez...), em português do Brasil, com um visual único, para jogar sozinho ou a dois no mesmo aparelho. Funciona sem internet.

O mesmo código vira um site (PWA, que pode ser instalado pelo navegador) e um app Android.

**Jogar no navegador:** https://andrexagris.github.io/JogosMobile/

Código aberto sob a licença [GPL-3.0](LICENSE). Créditos de terceiros em [CREDITS.md](CREDITS.md).

## Jogos

49 jogos, em teste e ajuste, em 8 categorias:

| Categoria | Jogos |
| --- | --- |
| Lógica | Campo Minado, Nonograma, Charada de Einstein, Akari, Tendas, Pontes, Rainhas, Ligue os Números, Apague as Luzes |
| Números | Sudoku (clássico ou com regras combinadas: diagonais, anti-rei, anti-cavalo, não consecutivo, killer, Kropki, XV, par e ímpar, termômetro), Sumplete, 2048, Conta Certa |
| Mover e encaixar | Blocos, Resta Um, Separe as Cores, Desbloqueio, Setas, Desembaraço |
| Palavras | Termo (com Dueto e Quarteto), Roda de Letras, Palavras Cruzadas (layout livre e grade densa) |
| Conhecimento e memória | Quiz, Rumo ao Milhão, Adivinhe o Filme, Sequência de Cores |
| Em grupo | Quem Sou Eu, Impostor, Mímica e Desenho, Stop (presenciais, passando um celular só) |
| Geografia | País pela Distância, Capital pela Distância, País pelo Contorno, Bandeira Revelada, Descobre Bandeiras, Viagem pelas Fronteiras, País pelas Pistas |
| Cartas e peças | Paciência, Paciência Spider, FreeCell, Mahjong Paciência, Mahjong, Truco, Pôquer, Vinte e Um |
| Tabuleiro e dados | Quatro em Linha, Damas, Xadrez, Reversi, Jogo da Velha (clássico e 3 × 3 tabuleiros), Pontinhos, Trilha, Go, Ludo, Jogo Real de Ur, Batalha Naval, Dominó, General, Dado Mentiroso |

Contra o computador (fácil, médio e difícil): Quatro em Linha, Damas, Xadrez, Reversi, Jogo da Velha, Pontinhos, Trilha, Go, Ludo, Batalha Naval, Dominó, General, Dado Mentiroso, Jogo Real de Ur, Mahjong, Truco e Pôquer. O computador é próprio do projeto (busca minimax com poda alfa-beta, rodando num Web Worker, nos jogos de tabuleiro; regras e simulação nas cartas), sem motor externo.

Multiplayer local (cada um no seu celular, na mesma rede Wi-Fi ou numa rede criada pelo host, sem internet): Quatro em Linha, Trilha, Xadrez, Damas, Reversi, Go, Jogo Real de Ur, Batalha Naval, Ludo, Jogo da Velha, Pontinhos, Dominó, Mahjong (o computador fica com os lugares vazios), Dado Mentiroso, General, Truco, Pôquer, Quiz e Impostor.

## Bancos de dados

Montados por scripts em `tools/dados/` a partir de fontes abertas; o resultado fica em `data/`, com a licença de cada fonte ao lado:

```sh
node tools/dados/paises.mjs     # data/paises: mledoze/countries (ODbL), Wikidata, Natural Earth
node tools/dados/palavras.mjs   # data/palavras: pythonprobr/palavras, AOSP LatinIME, Wikcionário
node tools/dados/wikidata.mjs   # data/conhecimento/filmes.json e tools/dados/gerado/wikidata.json (perguntas de modelo)
node tools/dados/montar.mjs     # data/conhecimento/banco.sqlite (o pnpm install já roda)
node tools/dados/dificuldade.mjs  # nota de dificuldade (1 a 5) das perguntas, usada no Rumo ao Milhão
```

As cartas do Quem Sou Eu (`data/quem-sou-eu/`) foram escritas para o projeto.

## Instalar no Android pelo Obtainium

1. Instale o [Obtainium](https://github.com/ImranR98/Obtainium) no celular.
2. Toque em **Adicionar app** e cole `https://github.com/AndrExAgris/JogosMobile`.
3. Confirme. O Obtainium baixa o `.apk` do último release (`minijogos-vX.Y.Z.apk`) e avisa quando sair versão nova.

Requer Android 7.0 ou mais novo.

## Rodar o site no servidor

Precisa de Docker com o plugin compose.

```sh
make up          # build e sobe em http://localhost:8080
make up PORTA=9000
make logs        # segue os logs
make status      # estado do container
make update      # git pull, rebuild e sobe
make down        # para e remove o container
make clean       # remove container, imagem e volumes
```

O container é só um nginx servindo arquivos estáticos. O progresso fica no aparelho de cada pessoa (IndexedDB), nunca no servidor.

## Desenvolvimento

Precisa de Node 20.19 ou mais novo (22 recomendado) e do pnpm, que vem com o Node pelo corepack (`corepack enable`).

```sh
make dev         # servidor de desenvolvimento
make test        # testes dos núcleos (Vitest)
make lint        # ESLint
make typecheck   # TypeScript e svelte-check
make build       # build do site em apps/web/dist
make apk         # APK de debug (precisa do Android SDK e do Node 22)
```

Estrutura:

```text
apps/web/              app Svelte + Vite (PWA) e projeto Android do Capacitor (android/)
packages/contrato/     tipos comuns dos jogos e gerador aleatório com semente
packages/ui/           Open Design (visual), ícones e peças de xadrez
packages/nucleo-*/     lógica pura de cada família de jogos (grade, cartas, dados, palavras, trivia, tabuleiro, estado, números)
packages/geo/          países, mapas e bandeiras
tools/dados/           scripts que montam os bancos de data/
tools/icones/          gera os ícones do app a partir de um SVG
docker/                Dockerfile e configuração do nginx
```

Cada jogo tem um núcleo de lógica pura (regras, gerador, solucionador e testes), separado da interface. Geradores lentos (Sudoku com regras, Nonograma, Charada) e o computador rodam num Web Worker.

## Publicação

- **Site:** cada push na `main` publica o app no GitHub Pages (`.github/workflows/pages.yml`).
- **APK:** uma tag `vX.Y.Z` gera o APK assinado e anexa ao release como `minijogos-vX.Y.Z.apk` (`.github/workflows/release.yml`). A chave de assinatura fica nos secrets do repositório e num backup fora dele; sem a mesma chave, o Android não aceita a atualização.

## Progresso

Partidas em andamento, estatísticas e recordes ficam no aparelho. Em **Mais → Exportar progresso** dá para salvar tudo num arquivo `.json` e, em outro aparelho, usar **Importar progresso**.
