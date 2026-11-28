# Licença dos bancos de conhecimento

## `banco.sqlite`: CC BY-SA 4.0

O banco de perguntas (`banco.sqlite`) é montado por `tools/dados/montar.mjs` e, por incluir traduções de bancos
sob CC BY-SA 4.0, é distribuído inteiro sob a **Creative Commons Atribuição-CompartilhaIgual 4.0 Internacional**
(https://creativecommons.org/licenses/by-sa/4.0/deed.pt_BR). A tabela `fontes` diz de onde veio cada pergunta
(coluna `fonte` da tabela `perguntas`):

| Fonte | O que é | Licença original |
| --- | --- | --- |
| `otqa` | Perguntas do [OpenTriviaQA](https://github.com/uberspot/OpenTriviaQA), traduzidas e adaptadas para o português (textos em `tools/dados/traducoes/`) | CC BY-SA 4.0 |
| `otdb` | Perguntas do [Open Trivia Database](https://opentdb.com), traduzidas e adaptadas para o português (textos em `tools/dados/traducoes/`) | CC BY-SA 4.0 |
| `wikidata` | Modelos preenchidos com fatos do [Wikidata](https://www.wikidata.org) (capitais, moedas, filmes, obras, elementos, Copas...) | CC0 |
| `curadas` | Perguntas escritas à mão para o projeto (`tools/dados/curadas/`) | GPL-3.0-or-later |
| `imagens` | Perguntas de bandeira e contorno: só apontam para o país (bandeiras do flag-icons, MIT; formas do Natural Earth, domínio público) | GPL-3.0-or-later |

Mudanças feitas nas perguntas traduzidas: tradução para o português do Brasil, adaptação de unidades e referências,
correção de erros, troca de opções erradas que não faziam sentido em português, nota de dificuldade de 1 a 5 e
reclassificação nas seis categorias do jogo. O id de cada pergunta traduzida (`otqa:...` ou `otdb:...`) é um resumo
(SHA-1) do texto original em inglês.

As tabelas `quiz`, `milhao` e `cruzadas` são cópias tiradas da tabela `perguntas`, prontas para cada jogo.

## `filmes.json`: CC0

Montado por `tools/dados/wikidata.mjs` a partir do Wikidata (CC0), para o Filme por Pistas.
