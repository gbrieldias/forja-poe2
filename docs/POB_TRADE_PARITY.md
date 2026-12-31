# Upgrader: igualdade com o Path of Building

A aba **Upgrader** (Mercado, até a 0.28.1), padrão de Melhorar equipamento, é o "Trade for these items" e o "Find best" do Path of Building Community para PoE2. Não é uma cópia reescrita: a Forja roda os arquivos originais e só preenche e lê as janelas deles.

> O modo padrão de Melhorar equipamento do Forja deverá manter equivalência funcional e matemática com Trade for these items e Find best do Path of Building Community para PoE2. Alterações futuras no algoritmo deverão preservar essa equivalência ou ser disponibilizadas como alternativas independentes.

## Referência

| | Versão | Commit | Data | Licença |
|---|---|---|---|---|
| Path of Building PoE2, a referência | 0.28.1, a mais nova publicada | `60e8e7c4b761f12421c6b883e17cf6fa7a94ab65` | 24/12/2026 | MIT |
| Path of Building PoE2, desenvolvimento | | `1c42e596f2306aa6a456bae393bdf51070f0472b` | 30/12/2026 | MIT |
| Path of Building PoE1, só leitura | 2.69.1 | `50c13571b721265578befae0603ed7756524da12` | | MIT |

Os arquivos do Trader (`ItemsTab`, `TradeQuery`, `TradeQueryGenerator`, `TradeQueryRequests`, `TradeQueryRateLimiter`, `TradeHelpers`, `TradeStatWeightMultiplierListControl`, `Item`, `QueryMods`, `TradeSiteStats`, `Calcs`) são idênticos na cópia da Forja, na 0.28.1 e no desenvolvimento. Nenhuma fórmula do PoE1 foi usada.

## Como funciona

```
tela (features/trader*.ts) → pedidos trader.* → main/src/builds/trader.ts → forja-ajudante --mercado → mercado.lua → TradeQuery originais
                                                        └→ windows/mercado.ts: a página oficial, uma vez por clique
```

- `--mercado` abre um processo só para isto, com o Path of Building **puro**: nada do que a Forja acrescenta às contas (`suplemento.lua`) entra ali.
- `mercado.lua` abre a janela original, escreve nos controles dela, clica em "Execute", captura a pesquisa e chama as funções originais de filtrar, avaliar e ordenar. Não tem fórmula nenhuma. Também lê da mesma conta as resistências, os atributos e o Espírito que a tela mostra.
- A build vai como está no arquivo. Com trocas feitas na Forja, o motor principal a grava pelo `SaveDB` do Path of Building (`F.exporta`), sem os acréscimos da Forja (`cru`).

| Original | Onde a Forja usa |
|---|---|
| `TradeQuery:PriceItem` (janela Trader) | `mercado.lua`, `abre` |
| `TradeQueryGenerator:RequestQuery` (Query Options) | `opcoes` e `executa` |
| `ExecuteQuery`, `FinishQuery`, `GenerateModWeights` | `anda`, em fatias, com andamento e cancelamento |
| `WeightedRatioOutputs`, `GetResultEvaluation` | `avalia` |
| `FilterToSafeItems`, `NormaliseQuality`, cópia de runas e encantamentos | `avalia` |
| `SortFetchResults` | `avalia`, as quatro ordens |
| `SearchWithQueryWeightAdjusted` | `ajusta`, um passo por clique |

## Padrões

DPS total 1,00 e Vida efetiva (EHP) 0,50; corrompidos e espelhados incluídos; runas e encantamentos em Copiar atuais; preço, nível e encaixes vazios sem limite; preço em equivalente de Exalted Orb; compra imediata; 2 páginas de 10; ordem por maior ganho. Vêm do próprio original, e não de uma lista da Forja.

Conta principal, de `WeightedRatioOutputs`: para cada atributo escolhido, valor com a peça dividido pelo valor de antes, vezes o peso, somados. Nos de "quanto menor, melhor", a transformação do catálogo original vem antes. A porcentagem da tela é a média das mudanças, na proporção dos pesos, também como no original.

## Teste diferencial

`ferramentas/paridade.mjs` compara a Forja com uma cópia oficial separada, dirigida por `ferramentas/paridade/oficial.lua`: outro programa, que clica na janela original e responde no lugar do site com anúncios fixos.

```
node ferramentas/paridade.mjs <pasta do Path of Building oficial> 1/16 saida.json     # 16 partes, até 1 minuto cada; no máximo 3 ao mesmo tempo
```

São as 40 builds de `dados/builds.json`, de todas as classes, com 4 espaços de cada uma, 12 conjuntos de opções, 5 de pesos, os 5 tipos de venda e 4 situações de resposta do site.

Resultado de 30/12/2026, com a 0.28.1, depois da opção das resistências e com ela desligada:

| O que foi comparado | Quantos | Iguais |
|---|---|---|
| Casos inteiros | 160 | 158 |
| Consultas ao site | 136 | 129 idênticas, 6 em que só o desempate mudou e a de um dos casos abaixo |
| Pesos de modificadores, sem contar os casos abaixo | 5.645 | 5.645 |
| Passos do ajuste do mínimo de pontos | 165 | 165 |
| Anúncios calculados | 1.889 | 1.889 |
| Listas ordenadas | 536 | 536 |
| Buscas que o original também recusa, com o mesmo aviso | 23 | 23 |

Espaços e itens: capacete, peitoral, luvas, botas, cinto, amuleto, anel, frasco, Jewel, os quatro únicos de efeito variável, arcos, bestas, cajado, lança, varinhas, cetros, adagas, espada, escudo, foco, aljava e mão vazia. Não caiu no sorteio nenhuma maça, nem outra arma corpo a corpo de duas mãos além do cajado.

**Os casos diferentes** são duas buscas de Against the Darkness em que um modificador recebeu outro peso. Repetidas, uma saiu igual. Na outra, o próprio original deu 4,09 numa vez e 4,31 na seguinte. Numa rodada anterior foi outra build, com o mesmo item, e o original, rodado 32 vezes, respondeu diferente dele mesmo em 3. Ele testa os modificadores numa ordem que o Lua não garante e, nesse item, que muda passivas por raio, a ordem às vezes altera o resultado. A Forja herda isso. O teste não perdoa a diferença: repita a parte antes de procurar defeito.

- **Tolerância:** 1e-9, relativa. Os números passam por texto entre os dois programas; nenhuma diferença maior foi aceita.
- **Empates:** o original corta a lista no limite de filtros do site. Entre dois atributos com exatamente o mesmo ganho, qual entra depende da ordem interna do Lua e muda de uma execução para outra, também no original. O teste exige os mesmos ganhos e os mesmos pesos em tudo o que os dois escolheram, e conta o caso à parte.

`tests/integration/trader.test.ts` confere o caminho da Forja: a build gravada gera a mesma pesquisa que o arquivo dela, uma ida ao site por clique, cancelar, pesos, build trocada e a proteção das resistências ligada e desligada.

Começo de uma consulta das duas partes, a mesma nos dois lados (primeira build da lista, arco, opções e pesos padrão):

```json
{"filters":{"type_filters":{"filters":{"category":{"option":"weapon.bow"},"rarity":{"option":"nonunique"}}}},"stats":[{"filters":[{"id":"explicit.stat_1202301673","value":{"weight":22.199850021574}},{"id":"explicit.stat_1509134228","value":{"weight":0.65086429842417}}
```

## Diferenças conhecidas

1. **A pesquisa sai pela página oficial, e não pela API.** O original usa a API com um registro que é dele. A Forja não o usa, e a GGG não abre registros novos (API_GGG.md). A consulta é a mesma, no endereço da página.
2. **A ordem do site** não cabe no endereço. A Forja clica uma vez em "Sum" na página (permissão já existente) e avisa quando a lista não veio da maior pontuação para a menor.
3. **O mínimo de pontos** o original ajusta sozinho, em até cinco pesquisas seguidas. Na Forja cada uma pede um clique, em "Baixar o mínimo e buscar" ou "Subir o mínimo e buscar". O valor seguinte é o do original.
4. **O texto do anúncio** vem da página lida, e não do JSON do site. As contas são as mesmas a partir do texto; a leitura da página ainda precisa ser conferida em mais anúncios reais.
5. **Charms** não têm pesquisa: o original também não gera.
6. **O DPS** é o do Path of Building puro. Pode não ser o do alto da tela, que segue o painel do jogo e as contas da Forja (CALCULATIONS.md).
7. **Modificadores obrigatórios e bloqueados** ficam guardados por espaço, em cada build, e aparecem na janela antes de pesquisar. O original começa vazio a cada vez.

## Não diminuir as resistências

Opção da Forja, que o original não tem. Vem desligada e é gravada em cada build. Desligada, nada muda na consulta, nas notas nem na ordem.

Ligada:

1. **Ao site** vai um piso para cada resistência marcada, em `pseudo_total_…_resistance`. `lisa`, em `mercado.lua`, calcula a build com uma peça lisa da mesma base e com a mesma peça dando 20% de cada resistência. As duas passam pelo caminho original dos anúncios, com as runas das opções. `somasResist` (`shared/trader.ts`) tira daí o que falta. Efeito que aumenta o que está escrito na peça, como o dos anéis, entra na conta.
2. O piso entra como modificador obrigatório, e o próprio original acerta o limite de filtros. Por isso podem sair da consulta os atributos de menor peso. Os pesos dos que ficam não mudam.
3. **Quem decide é a conta de cada peça.** A que deixa uma resistência marcada abaixo do mínimo some da lista, e a tela diz quantas sumiram. Resistência que já está abaixo não pode cair mais. Notas e ordem continuam as do original.

Os mínimos são os mesmos das outras abas (`minimosResist`). Limites:

- Peça que dá resistência de um jeito que o site não soma, como "por encaixe", não vem na pesquisa protegida.
- Build em que uma resistência depende de outra pode receber um piso alguns pontos acima do necessário.
- Num cetro com bônus para aliados, o original perde resistência só por refazer a conta. Por isso a build de hoje também é medida com a peça em uso posta de novo.
- Com "Copiar atuais" e uma runa presa à peça em uso, o original pode copiar essa runa no lugar da outra. A resistência mostrada segue a conta dele.

## Atualizar o Path of Building

1. Troque `dados/pob` pela versão nova e compare os arquivos listados em Referência com os de antes.
2. Rode as 16 partes contra a cópia oficial da mesma versão.
3. Diferença: corrija `mercado.lua`, que é quem conhece os nomes dos controles. Não corrija o número.
4. Atualize a tabela de versões e o resultado aqui.
