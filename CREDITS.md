# Créditos

Código, dados e recursos de terceiros usados no Minijogos. Cada item vem com a licença original, guardada no repositório junto do arquivo.

| Item | Autor | Licença | Link |
| --- | --- | --- | --- |
| Open Design 2 (tokens, componentes CSS, script de preferências) | André (AndrExAgris) | GPL-3.0 | https://github.com/AndrExAgris/OpenDesign (cópia em `packages/ui/open-design/`) |
| Tabler Icons 3.50.0 (SVG copiados para `packages/ui/icones/`) | Paweł Kuna | MIT | https://github.com/tabler/tabler-icons |
| Ícones dos jogos e categorias (`apps/web/src/assets/icones/`, sem o fundo e com `currentColor`; lista por autor em `AUTORES.json`) | game-icons.net: Lorc, Delapouite, Skoll, Quoting, Carl Olsen, Cathelineau, Faithtoken | CC BY 3.0 | https://game-icons.net |
| Ícones próprios (`apps/web/src/assets/icones/proprio-*.svg`, de `tools/icones/desenhar.mjs`) | Minijogos | GPL-3.0 | este repositório |
| Inter | Rasmus Andersson | SIL OFL 1.1 | https://github.com/rsms/inter |
| Source Serif 4 | Adobe | SIL OFL 1.1 | https://github.com/adobe-fonts/source-serif |
| JetBrains Mono | JetBrains | SIL OFL 1.1 | https://github.com/JetBrains/JetBrainsMono |
| Symbols Nerd Font 3.4.0 | Ryan L McIntyre e colaboradores | MIT (os conjuntos de ícones incluídos têm licenças próprias) | https://github.com/ryanoasis/nerd-fonts |
| Gerador e solucionador do Minas, portados de `mines.c` | Simon Tatham e colaboradores | MIT | https://www.chiark.greenend.org.uk/~sgtatham/puzzles/ |
| Peças de xadrez "Cburnett" (`packages/ui/pecas/cburnett/`) | Colin M.L. Burnett | GPLv2 ou posterior | https://github.com/lichess-org/lila/tree/master/public/piece/cburnett |
| Problemas de xadrez (`data/xadrez/problemas.txt`, recorte de 4.500) | Lichess e colaboradores | CC0 1.0 | https://database.lichess.org/#puzzles |
| Bandeiras flag-icons 7.6.0, formato 4:3 (`packages/geo/bandeiras/`) | Panayiotis Lipiridis e colaboradores | MIT | https://github.com/lipis/flag-icons |
| Base de países (`data/paises/paises.json`, derivada) | Mohammed Le Doze (mledoze/countries) | ODbL 1.0 | https://github.com/mledoze/countries |
| Capitais, coordenadas e população dos países | Colaboradores do Wikidata | CC0 | https://www.wikidata.org |
| Formas dos países (`data/paises/formas.json`, 1:50m) e contornos em alta resolução (`data/paises/contornos.json`, 1:10m) | Natural Earth | Domínio público | https://www.naturalearthdata.com |
| Palavras válidas (base de `data/palavras/termo.json` e `roda.json`) | pythonprobr/palavras | MPL-2.0 | https://github.com/pythonprobr/palavras |
| Frequência das palavras (dicionário do teclado, `pt_BR_wordlist.combined`) | The Android Open Source Project | Apache 2.0 | https://android.googlesource.com/platform/packages/inputmethods/LatinIME/ |
| Dicas das cruzadas (`data/palavras/dicas-cc-by-sa.json`) | Colaboradores do Wikcionário, via Wiktextract/kaikki.org | CC BY-SA 4.0 | https://pt.wiktionary.org |
| Perguntas traduzidas no banco de conhecimento (`data/conhecimento/banco.sqlite`) | Colaboradores do OpenTriviaQA (uberspot) | CC BY-SA 4.0 | https://github.com/uberspot/OpenTriviaQA |
| Perguntas traduzidas no banco de conhecimento (`data/conhecimento/banco.sqlite`) | Colaboradores do Open Trivia Database | CC BY-SA 4.0 | https://opentdb.com |
| Perguntas de modelo e filmes (`data/conhecimento/`) | Colaboradores do Wikidata | CC0 | https://www.wikidata.org |
| Anos dos acontecimentos da Linha do Tempo (`data/linha-tempo/`, conferidos pelo `tools/dados/linha-tempo.mjs`) | Colaboradores do Wikidata | CC0 | https://www.wikidata.org |
| sql.js 1.17.0 (SQLite em WebAssembly, lê o banco de conhecimento no app) | sql.js e o projeto SQLite (domínio público) | MIT | https://github.com/sql-js/sql.js |
| Java-WebSocket 1.6.0 (servidor da sala multiplayer no APK) | Nathan Rajlich e colaboradores | MIT | https://github.com/TooTallNate/Java-WebSocket |
| uqr 0.1.3 (gera o QR da sala; baseado no gerador de Project Nayuki) | Anthony Fu e Project Nayuki | MIT | https://github.com/unjs/uqr |
| jsQR 1.4.0 (lê o QR da sala com a câmera) | Cosmo Wolfe e colaboradores | Apache 2.0 | https://github.com/cozmo/jsQR |
| Baralho padrão (`apps/web/src/assets/cartas/padrao/`, WebP gerados no projeto Assistente de Tabuleiro) | AustinGabriel (Public Domain and CC0 Playing Cards) | CC0 1.0 | https://github.com/AustinGabriel/Public-Domain-and-CC0-Playing-Cards |
| Baralho espanhol (`apps/web/src/assets/cartas/espanhol/`, moedas de ouros redesenhadas no projeto Assistente de Tabuleiro) | Basquetteur e Germarquezm (Wikimedia Commons), vetorizadas por gjenkins20 | CC BY-SA 3.0 | https://github.com/gjenkins20/spanish-playing-cards-svg |
| Peças de Mahjong (`apps/web/src/assets/mahjong/`, conjunto de Hong Kong) | samoheen (mahjong-tiles) | CC0 1.0 | https://github.com/samoheen/mahjong-tiles |
| Frases do Criptograma (`data/criptograma/frases.txt`): provérbios populares e citações de autores em domínio público, traduzidas para o projeto | Minijogos | GPL-3.0 (provérbios e originais em domínio público) | este repositório |

O ícone do app (`tools/icones/icone.svg`) e as miniaturas dos jogos (`apps/web/src/jogos/Miniatura.svelte`) são desenhos próprios do projeto, sob GPL-3.0. As cartas do Quem Sou Eu (`data/quem-sou-eu/`) também foram escritas para o projeto.

Os textos das licenças das fontes e dos ícones estão em `packages/ui/open-design/fontes/licencas/` e `packages/ui/icones/LICENSE`. O aviso de copyright do Simon Tatham está no topo de `packages/nucleo-grade/src/minas/gerador.ts`.

Bibliotecas usadas no build e no app (Svelte, Vite, Capacitor, Workbox e outras) vêm pelo npm, cada uma com sua licença no próprio pacote; todas são MIT, Apache 2.0, BSD ou ISC.
