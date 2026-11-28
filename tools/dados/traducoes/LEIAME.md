# Perguntas traduzidas (CC BY-SA 4.0)

Traduções e adaptações para o português do Brasil de perguntas do
[OpenTriviaQA](https://github.com/uberspot/OpenTriviaQA) e do [Open Trivia Database](https://opentdb.com),
ambos sob CC BY-SA 4.0. Estes arquivos ficam sob a mesma licença.

Formato de cada `.txt`:

```text
@categoria mundo|artes|sociedade|ciencia|esporte|variedades   (vale até o próximo @categoria)
@tema nome-do-tema                                           (usado para variar o sorteio)
id da original|nota de 1 a 5|pergunta|certa|errada|errada|errada|dica de cruzada (opcional)
```

O id (`otdb:...` ou `otqa:...`) é o começo do SHA-1 do texto original em inglês
(`tools/dados/fontes/ler.mjs`). `recusadas.txt` guarda os ids revisados e deixados de fora (assunto
local demais, depende do inglês, errado, nicho...), um por linha, para não voltarem na lista de pendentes:

```sh
node tools/dados/fontes/pendentes.mjs resumo
node tools/dados/fontes/pendentes.mjs otdb "General Knowledge" 80
node tools/dados/montar.mjs
```
