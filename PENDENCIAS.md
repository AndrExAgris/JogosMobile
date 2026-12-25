# Pendências

## Tradução do OpenTriviaQA (não apagar até terminar)

Rodada de 22/12/2026: traduzidas 617 perguntas novas do OpenTriviaQA (de 790 para 1.407 no banco; banco total com 5.939 perguntas). O resto de cada lote foi recusado em `tools/dados/traducoes/recusadas.txt` (americano, nicho ou dependente do inglês).

Onde parou (`node tools/dados/fontes/pendentes.mjs resumo`):

| Categoria do OpenTriviaQA | Situação |
| --- | --- |
| sports, hobbies, people, religion-faith | Terminadas |
| humanities | 282 faltam (260 feitas) |
| animals | 407 faltam |
| history | 736 faltam |
| world | 1.972 faltam |
| general | 1.578 faltam |
| geography | 458 faltam |
| literature | 795 faltam |
| science-technology | 1.478 faltam |
| movies | 2.740 faltam |
| music | 3.571 faltam |
| for-kids | 445 faltam |
| brain-teasers | 88 faltam |

Próximo passo: terminar `humanities` (o arquivo é `otqa-humanidades.txt`), depois `history` e `world` (Mundo), `animals`, `general` (Variedades) e o resto.

Como continuar:

1. Baixar a fonte se faltar: `git clone https://github.com/uberspot/OpenTriviaQA tools/dados/.cache/fontes/OpenTriviaQA`.
2. Listar um lote: `node tools/dados/fontes/pendentes.mjs otqa <categoria> 150`.
3. Escrever as traduções no `.txt` da categoria (`id|nota|pergunta|certa|errada|errada|errada[|dica]`, com `@categoria` e `@tema` antes de cada bloco) e pôr os ids não aproveitados em `recusadas.txt` (`id motivo | pergunta original`).
4. `node tools/dados/montar.mjs` e `corepack pnpm test`.

## Truco gaudério: o que ficou de fora do regulamento

O jogo segue o regulamento do truco cego da CBTG, menos três pontos: quem canta flor não aumenta depois que o outro responde só "flor"; não há "peço flor" nem multa para quem esconde a flor (basta não cantar); e vale a regra da mão geral também no 1 contra 1, sem os valores reduzidos do jogo de testa (falta envido a 6).

O truco mineiro varia de lugar para lugar: aqui o seis vale 8 e o nove vale 10 (Wikipédia e pagat.com); há quem jogue com 6 e 10.
