# Rodada de dezembro de 2026 (início: 25/12/2026), rumo à 0.36.0

Tag de retorno: `antes-rodada-dez-2026`. O que está marcado já tem commit.

## Seção 3: itens

- [x] Remover a Cifra de César (as estatísticas antigas ficam no banco, sem aparecer)
- [x] README: Android 8.0
- [x] Juntar Capitais do Mundo e Descobre Bandeiras num jogo só, com os dados dos dois
- [x] Tela antes do jogo: prévia do tabuleiro, sem estatísticas zeradas
- [x] 15 deslizante
- [x] Código da Cor
- [x] País pela Distância: modo só com capitais
- [x] Símbolos no Separe as Cores
- [x] Grade de Países
- [x] Mancala (computador, a dois, multiplayer)
- [x] Problemas de xadrez (banco do Lichess, CC0)
- [x] Canastra: buraco aberto e fechado
- [x] Truco: paulista, mineiro e gaudério
- [x] Multiplayer: salas abertas na mesma rede Wi-Fi
- [x] CLAUDE.md, README, CREDITS, PENDENCIAS

## Fontes das regras

- Truco gaudério: regulamento do Truco Cego da CBTG (cbtg.com.br/documentos/10/20190326033714_5777.pdf) e pagat.com/put/truco_ar.html. Partida em 24 tentos, mão geral.
- Truco mineiro: verbete Truco da Wikipédia em português e pagat.com/put/truco_br.html. Mão 2, truco 4, seis 8, nove 10, doze 12, mão de dez.
- Buraco fechado: jogosdorei.com.br/regras-buraco-fechado.php e pagat.com/rummy/buraco.html.
- Mancala: verbete Kalah da Wikipédia.

## Rodadas de autocrítica

### 1. Pedido e regras (feita)

Comparado item por item com a seção 3 e com as fontes das regras.

- Truco gaudério: o regulamento deixa repetir o real envido, e o jogo só deixava um. Corrigido.
- País pelas Pistas e Adivinhe o Filme ficavam sem prévia antes do jogo. Agora têm (só Impostor, Mímica e Quem Sou Eu, que não têm tabuleiro, ficam sem).
- Truco: a descrição na lista ainda dizia só paulista. Corrigido.
- Problemas de Xadrez e Grade de Países: ver a solução aparecia como "Derrota". Agora é "Fim de jogo".
- Faltava teste do truco mineiro e gaudério e da canastra fechada em rede. Feito.
- Travessão como valor vazio nas estatísticas: trocado.

### 2. Erros e dados (feita)

- Migração conferida com dados de verdade: partidas jogadas no app da 0.35.0 (o que está no APK publicado) abertas na versão nova, no navegador. O banco fica idêntico, as partidas de Capitais, Bandeiras, Truco e Canastra continuam, os números aparecem somados por modo e a Cifra de César some dos recentes sem erro.
- Grade de Países: numa partida retomada, tirar um país mudava a casa escolhida para outra. Corrigido.
- 70 toques ao acaso em cada jogo novo ou mudado, com a tela virando e o app fechado e reaberto no meio: nenhum erro de página.
- Fila dos problemas de xadrez com valor inválido no aparelho: recomeça sem travar.
- Anúncio de sala torto ou falso na rede: recusado (teste).
- Estilo `grade` do Código da Cor com o mesmo nome de uma classe do Open Design (o mesmo defeito que desmontou a Grade de Países): renomeado.

### 3. Uso e aparência (feita)

Imagens renderizadas no navegador: 411 × 830, 360 × 640, letra 30% maior e deitado (830 × 384), nos jogos novos e alterados.

- Deitado: Código da Cor e 15 Deslizante encolhiam até não dar para usar, e no Truco e na Canastra a mão ficava cortada. Agora o Código da Cor põe a grade ao lado do teclado, os tabuleiros têm tamanho mínimo e as mesas de cartas rolam.
- 360 × 640: a última fileira de teclas do Código da Cor ficava fora da tela, e as cartas do Truco em duplas cobriam as dos lados. Corrigido.
- Letra grande: "Vermelho" quebrava em duas linhas no Código da Cor. Corrigido.
- Toque: todo botão tem 48 px de área pelo Open Design; as casas de tabuleiro cabem na largura da tela. Leitor de tela: nenhum botão sem nome nos jogos novos.

### 4. Desempenho (feita)

- Geradores, 400 partidas por nível: Grade de Países 3 a 5 ms na mediana e 59 ms no pior caso; 15 Deslizante menos de 4 ms.
- Mancala no Difícil chegava a 1 s por lance no servidor: a busca foi cortada pela metade. Roda no Web Worker, sem travar a tela.
- No navegador com a CPU 5 vezes mais lenta, todo jogo novo abre em menos de 1 s, com no máximo uma pausa de 0,45 s ao montar a tela. Memória do JavaScript: 9 MB depois de abrir dez jogos.
- Bateria: a procura de salas só roda com a tela Entrar aberta e visível.
- APK sem assinatura: 9.955.838 bytes, contra 9.696.446 da 0.35.0 (2,7% a mais; o recorte dos problemas de xadrez é a maior parte).

### 5. Revisão final (feita)

- Usado do começo ao fim como pessoa nova, no navegador: lista, categoria, Grade de Países completa, problema resolvido até o fim, Código da Cor acertado, Mancala a dois, ajuda do Truco e estatísticas.
- Conferidos créditos (Lichess no CREDITS e no Sobre), README, CLAUDE.md, travessões e restos da Cifra de César e do Descobre Bandeiras.
- Funções do truco usadas só no próprio arquivo deixaram de ser exportadas.
- Suíte completa: 453 testes passando, lint e tipos sem erro, build e APK de release locais sem falha.

Versão 0.36.0 pronta e com commit local, ainda NÃO publicada: o envio da main e da tag `v0.36.0` foi bloqueado pela permissão automática do Claude Code. Falta: enviar a main, criar e enviar a tag, conferir o APK assinado e pôr as notas na release.

---

# Progresso da sessão de melhorias (início: 24/12/2026, 03:26 UTC)

Tag de retorno: `pre-melhorias`. Ferramentas da sessão (fora do repositório): fotos com Playwright em 411 × 830 (A24).

## Rodada 1

| Área | O que mudou |
| --- | --- |
| Base comum | Reiniciar pergunta antes também nos jogos sem desfazer; gravação fora da jogada (300 ms, na hora ao sair); resultado espera a última jogada aparecer; recorde com confete; som curto em toda jogada; fim sem vibração dupla |
| Progresso | A cópia leva também favoritos, recentes e escolhas de cada jogo |
| Memória em Cores | Corrigido: partida nova com a mesma primeira cor não mostrava a sequência; reiniciar no meio misturava duas; ao errar, pisca a cor certa |
| Desbloqueio | Gerador novo (busca local): Difícil sai sempre na faixa e em menos de 1 s |
| Paciência, FreeCell, Spider | Arrastar cartas (destinos acesos), cartas voam até o lugar, dica (Paciência e Spider), final automático carta por carta também com monte (virando 1) e no FreeCell; o toque não troca mais coluna inteira por outra vazia; o Ás vai para a casa do naipe dele |
| Conexões, Linha do Tempo | Guardam a partida, confirmam antes de reiniciar, "?" durante o jogo, mesmo fim dos outros jogos |
| Início e lista | Favoritos no início, marca de "partida guardada" nos atalhos, "Todos os jogos" fecha a grade das categorias; descrição em até 2 linhas na lista |
| Pistas de Cor, Ponto Certo, Dois Eixos, Impostor, Mímica | "Como jogar" acessível durante a partida; reiniciar pergunta antes; botões do Pistas de Cor cabem na tela |
| Cobrinha, Despenca, Quebra-Tijolos | Corrigido: abrir a ajuda ou o aviso de reiniciar não pausava; Despenca retomado volta pausado; clarão e pontos ao fechar linhas, tijolo some com efeito, som ao comer |
| Xadrez, Damas, Trilha | Peças deslizam (também o lance do computador e no multiplayer); último lance marcado nas Damas; empate por repetição no Xadrez; Damas e Trilha locais empatam nos mesmos limites do multiplayer (20 lances só de damas, 50 sem tirar peça) |
| Batalha Naval | Corrigido: fechar o app logo depois de um tiro na água deixava a partida guardada parada para sempre |
| Quatro em Linha, Reversi, Go | Peça cai, peça vira, último lance marcado; Go explica por que um lance não vale |
| Dado Mentiroso, Gamão | Nomes iguais em toda a tela ("PC 1"); fim do Gamão sem som dobrado |
| Akari | Difícil gera em 12 ms (antes 1,7 s na mediana, 3,9 s no pior) e sempre com solução única (antes, às vezes não) |
| Nonograma, Pistas de Cor | Margem da esquerda das pistas; tela sem rolagem de 12 px |
| Cobrinha, Despenca | Corrigido: o campo às vezes esticava, com uma faixa vazia embaixo e rolagem na tela |
| Quiz, Capitais, Descobre Bandeiras | Som e vibração de acerto; no acerto a próxima vem sozinha em 1,1 s (no erro, continua o botão) |
| Milhão, Filme, Contorno, Bandeira Revelada, Forca, Caça-palavras, Conexões, Linha do Tempo | Retorno próprio de acerto e de erro |
| Roda de Letras | Palavra errada explica e treme; dica acaba quando não há o que mostrar; dica usada não passa para outra palavra |
| Aritmética | Corrigido: desfazer deixava um número fantasma escolhido e a conta seguinte dava erro; resultado fica no lugar |
| Livre as Setas | Corrigido: fechar o app na saída da última seta guardava uma grade vazia sem fim |
| 2048 | A peça anda durante o gesto, sem esperar soltar o dedo; som ao juntar |
| Desembaraço, Blocos | Toque sem mover não gasta desfazer; som ao limpar |
| Ligue, Nonograma, Akari, Tendas, Rainhas, Sumplete, Roda | Arrasto rápido não pula mais casas (Nonograma: 3 de 10 antes, 10 de 10 agora) |
| Ligue, Pontes | Aviso quando os números batem mas ainda falta algo; Pontes explica a ponte que cruza |
| Quatro, Reversi, Damas, Xadrez, Trilha, Velha | O computador escolhe o mesmo lance (299 de 299 conferidos) em 33% a 65% do tempo de antes |
| Termo | Letras viram uma a uma; palavra repetida avisa e não gasta tentativa; palpite inválido treme |
| Quem Sou Eu | Corrigido: o acerto no último segundo não contava; sair na contagem deixava o relógio correndo |
| Minas | Reiniciar pergunta antes de apagar a partida; som ao abrir e marcar |
| Slitherlink | Arrasto rápido não pula linhas; fim sem som dobrado |
| Pife, Canastra, Dominó | A carta ou pedra recém-comprada fica marcada |
| Multiplayer | Som e vibração quando chega a sua vez; jogada recusada tem retorno; peças do Quatro e do Reversi animam |
| Mais, Todos os jogos | Ligar Sons ou Vibração já dá uma amostra; o campo de busca inteiro recebe o toque |
| Sudoku | Linha, coluna ou caixa completa brilha e soa; arrasto rápido não pula casas; corrigido: com várias casas escolhidas, o número escrito com dígito travado não limpava as notas |
| Charada de Einstein | Som próprio quando a jogada cumpre ou quebra uma dica |
| Mahjong Paciência | O par sai com animação; peça presa treme e explica por quê |
| Mahjong, Pôquer, Pôquer Fechado | Aviso quando um descarte serve; som ao levar o pote |
| Livre as Setas | Corrigido: a seta bloqueada saltava 6 casas ao tremer (duas animações com o mesmo nome) |
| Separe as Cores | Dica (origem sobe, destino tracejado); avisa quando dali não há mais saída; camadas animam |
| Trilha | Peças deslizam (também no multiplayer); última peça marcada no jogo local; som no moinho |
| Spider, Resta Um | Spider avisa quando não há jogada útil e soa ao completar; no Resta Um, peça sem pulo treme |
| Ludo | Corrigido: contra um computador, o placar mostrava a cor errada (verde; as peças são roxas) |
| Quiz | Botão "Outra de (categoria)" para repetir com um toque |
| Vinte e Um, Escada | Som do resultado e da dica; cartas chegam uma depois da outra |
| Criptograma, Forca | Palavra partida não deixa uma letra sozinha na linha |
| Telas de 360 × 740 | Os 77 jogos medidos: nada para fora da tela; "Conhecimento" e "Entretenimento" não partem mais; Pistas de Cor cabe; números da Charada com toque maior |

**Rodada 1 completa em 24/12/2026.**

## Rodada 2

| Área | O que mudou |
| --- | --- |
| Os 77 jogos | Robô joga ao acaso, sai e retoma: nenhum erro; achou os jogos em grupo que perdiam a partida |
| Ponto Certo, Dois Eixos, Pistas de Cor, Impostor | A partida fica guardada ao sair da tela, com "Continuar a partida" |
| Nonograma | X automático ao fechar linha ou coluna (dá para desligar), no mesmo desfazer do traço |
| Xadrez, Damas | Peças também se arrastam (local e multiplayer); explicam peça sem lance, xeque e captura obrigatória; peças tomadas à vista contra o computador |
| Trilha, Go | Corrigido: o tabuleiro pulava 20 px quando o computador pensava |
| Termo | "Em outro lugar" tem um ponto além da cor, e o leitor de tela diz a marca |
| General | Corrigido: a partida perdida para o computador era registrada e comemorada como vitória |
| Desbloqueio | Dica: marca o próximo bloco do caminho mais curto |
| Akari, Tendas, Rainhas, Sumplete | Dica: aponta primeiro o que está errado, depois a casa mais fácil de deduzir |
| Nonograma, Slitherlink, Pontes, Ligue, Luzes | Dica em todos (no Nonograma, diz por qual linha ou coluna dá para deduzir) |
| Pontes | O gerador agora só entrega grades de solução única |
| Palavras Cruzadas | Botão que revela uma letra (contadas no fim); aviso quando a grade enche com erro; a lista de dicas leva à palavra |
| Caça-palavras | Dica marca a primeira letra de uma palavra que falta |
| Geografia | Som e vibração a cada palpite; o último fica destacado na lista, que se reordena |
| FreeCell | Dica com um resolvedor: mostra a próxima jogada de um caminho que termina (99 de 100 mãos) |
| Fluidez | 77 jogos com CPU 4× mais lenta: 60 quadros por segundo nos de ação; nada a corrigir |
| Canastra | Corrigido: no fim da mão, computadores com uma carta passavam a mesma carta pelo lixo para sempre (3 em 1.200 partidas simuladas; agora 0 em 3.000) |
| General, Mentiroso, Ludo, Ur, Gamão | Som e vibração (dado, marcar, comer peça, perder dado); no General, riscar com 0 pede um segundo toque |
| Partidas antigas | 77 jogos salvos na versão de antes e reabertos na nova: 65 continuaram sem erro, estatísticas idênticas |
| Letra e densidade maiores, 360 × 640, computador, sem internet | Só detalhes (nome cortado na Velha, Xadrez e Caça-palavras rolando em tela baixa) |

## Decisões para o André conferir

- Xadrez: a terceira repetição da posição empata sozinha (na regra oficial, um jogador pede).
- Quiz, Capitais e Descobre Bandeiras: no acerto, a próxima pergunta vem sozinha depois de 1,1 s.
- Damas e Trilha: limites de empate do multiplayer passaram a valer também no jogo local.
- Nonograma: X automático ligado por padrão.
- Dicas novas (Desbloqueio, Akari, Tendas, Rainhas, Sumplete, Nonograma, Slitherlink, Pontes, Ligue, Luzes, Caça-palavras, FreeCell, letra nas Cruzadas): sem limite e sem contar nas estatísticas.
- General: riscar com 0, havendo casa que pontua, pede um segundo toque.

## Situação

Duas rodadas completas e os últimos ciclos só com detalhes. Entregue na v0.35.0 (24/12/2026).

## Sugestões grandes (não feitas)

- Modo para daltônicos em todo o app (o Separe as Cores depende só da cor).
- Desafio do dia (o mesmo quebra-cabeça para todos) e compartilhar o resultado.
- Zoom no Akari Difícil (casas de 23 a 27 px).
- Rodar as simulações de partidas só entre computadores na CI, para achar impasses raros.

## Tentado e desfeito

- Slitherlink: parar a busca assim que o laço fecha. Só 6% mais rápido (304 → 285 ms); não valeu a mudança.
- Quiz: hífen opcional em "Entretenimento", para letra grande. Passou a partir a palavra onde antes ela cabia.
