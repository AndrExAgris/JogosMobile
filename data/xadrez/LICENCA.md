# Licença dos problemas de xadrez

`problemas.txt` é um recorte do [banco de problemas do Lichess](https://database.lichess.org/#puzzles),
publicado pelo Lichess em domínio público ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)).

- Cada linha: `id;posição (FEN);lances;nota`. O id é o do Lichess: `https://lichess.org/training/<id>`.
- Só estes campos foram guardados. Ficaram de fora a partida de origem, os temas, a abertura e os
  números de uso.
- Critérios e geração: `tools/dados/problemas-xadrez.mjs`.
