# Motor de otimização

Vale para o Conselheiro da Forja, que é opcional. A aba Mercado, o padrão, não usa nada daqui: ela segue o Path of Building (POB_TRADE_PARITY.md).

Como a Forja decide que peças trocar juntas. O que é de um espaço só está em ITEM_OPTIMIZER.md; os textos e a tela, em RECOMMENDATION_ENGINE.md e FORJA_ADVISOR.md.

## O que estava errado

Medido antes de mexer, com `node ferramentas/mede-melhorar.mjs motor`: mercado simulado de 1.500 raras por espaço, todas calculadas, em 8 combinações de build e espaço.

- **Achar a melhor peça de um espaço já funcionava.** A primeira página da pesquisa principal trazia a melhor do mercado inteiro em 8 de 8. Entre as 10 melhores, trazia de 3 a 9.
- **Cada espaço era visto sozinho.** Onde a resistência estava justa, de 84% a 95% das peças eram reprovadas por derrubá-la, mesmo quando outra troca a reporia.
- **Orçamento não existia.** "Pagar até" só escondia item caro.

Por isso a pesquisa por espaço ficou, com duas ampliações, e o que é novo é o conjunto.

## O problema

Escolher no máximo uma peça por espaço, dentro de um preço, é uma mochila de múltipla escolha, com um agravante: o valor de um conjunto não é a soma das partes. Dano multiplica, resistência tem limite, atributo de uma peça libera outra. Só a conta inteira do Path of Building (de 11 a 19 ms) diz quanto vale, e 200 anúncios em 4 espaços dão milhões de conjuntos.

## Algoritmos avaliados

| Família | Decisão | Motivo |
|---|---|---|
| Pesos por atributo | só para achar candidatos no site | são uma derivada em um ponto; deixam de valer depois da troca. É o alerta do Raidbots e do Ask Mr. Robot |
| Força bruta | gabarito dos testes | exata, e inviável fora deles |
| Programação linear, mochila clássica | não | pedem valor somável |
| Só o modelo de previsão | não | errou em 8 de 14 cenas com melhora possível |
| Sorteio | cota pequena de exploração | acha o melhor em 4 de 14 |
| Subida de encosta com recomeço | aproveitada no retoque final | 9 de 14 sozinha |
| Genético | não | 9 de 14, e muda de resposta a cada semente |
| Bayesiano, aprendizado de ordenação | não | pedem treino ou dependência pesada; a previsão física já basta para filtrar |
| **Feixe com previsão, conta real e retoque** | **escolhido** | 14 de 14 com 400 contas; a mesma entrada dá sempre a mesma saída |

A coluna compara com a mesma quantia de contas (cerca de 340), nas cenas de orçamento largo descritas abaixo. São 14 cenas: poucas para uma porcentagem, suficientes para descartar os que erram metade.

## Como funciona (`shared/combina.ts`)

1. Toda peça é calculada sozinha.
2. De cada espaço ficam as melhores por motivos diferentes: ganho, ganho sem olhar o que quebra, só dano, só defesa, preço, e quem tem resistência ou atributo de sobra para emprestar.
3. Uma previsão barata junta as trocas: dano e defesa multiplicam, resistência e atributo somam, o limite vale. **Ela só escolhe o que calcular.**
4. O Path of Building calcula os pares promissores. A cota se divide: melhores em três faixas de preço, por Divine, um lado só, os reprovados por pouco e exploração.
5. O erro da previsão em cada par corrige a previsão dos trios, que passam pelo mesmo processo.
6. Retoque: em volta do melhor de cada faixa de preço, troca, tira ou põe uma peça até ninguém ganhar.

Nenhum número previsto chega à tela.

## Comparação com a regra antiga

`node ferramentas/mede-melhorar.mjs combina`. Quatro builds (b00, b13, b20, b22), quatro sorteios, 28 raras em quatro espaços, no lugar das peças de partida raras medianas. Cada cena tem todos os conjuntos de até três peças calculados (até 1.526), e dois orçamentos.

"Regra antiga" é seguir a recomendação de cada espaço, da de maior ganho para a de menor, até o dinheiro acabar. A 0.18 não montava conjuntos, então isso reproduz o que uma pessoa faria com ela.

Ganho no objetivo, orçamento largo:

| Build, sorteio | Melhor possível | Antiga | Nova, 400 contas | Nova, 150 contas |
|---|---|---|---|---|
| b00, 5 | 8,33 | 6,62 | 8,33 | 8,33 |
| b13, 5 | 7,66 | 7,66 | 7,66 | 7,66 |
| b20, 5 | 7,20 | 2,91 | 7,20 | 7,20 |
| b22, 5 | 3,71 | 1,00 | 3,71 | **1,00** |
| b00, 11 | 18,47 | 12,57 | 18,47 | 18,47 |
| b13, 11 | 9,44 | quebra a build | 9,44 | 9,44 |
| b20, 11 | 2,51 | 2,42 | 2,51 | 2,51 |
| b22, 11 | nada melhora | nada | nada | nada |
| b00, 23 | 24,48 | 24,48 | 24,48 | 24,48 |
| b13, 23 | 9,14 | 1,01 | 9,14 | 9,14 |
| b20, 23 | 5,31 | quebra a build | 5,31 | 5,31 |
| b22, 23 | 7,14 | 6,51 | 7,14 | 7,14 |
| b00, 37 | 5,80 | 5,80 | 5,80 | 5,80 |
| b13, 37 | 8,42 | quebra a build | 8,42 | **8,00** |
| b20, 37 | 6,51 | 6,51 | 6,51 | 6,51 |
| b22, 37 | nada melhora | nada | nada | nada |

- Com 400 contas (o padrão), o melhor conjunto saiu em 16 de 16, e recall, precisão e NDCG entre os 10 primeiros foram 1 onde havia ganho. Em 10 delas a regra antiga ficou abaixo, e em 3 dessas ela juntava peças boas sozinhas que quebram a build ou pioram algo pedido.
- Com cerca de 150 contas, perdeu o melhor em 2 de 16. É o preço da análise Rápida.
- Orçamento curto (até 77 conjuntos): igual ao melhor possível em 16 de 16.
- Sem limite de gasto e com a melhor peça custando 500 Divine: a recomendação achada foi igual à que sai de todos os conjuntos calculados, em 16 de 16. A busca reserva contas para um décimo e um centésimo do preço da peça mais cara; antes disso, num caso real, ela não calculava o melhor conjunto barato.
- Tempo: de 2,9 a 4,6 segundos com 400 contas, contra 12 a 25 da busca exaustiva.

**Limites da medida:** as raras são sorteadas com os pesos do jogo, mas os preços são inventados pelo teste. As cenas têm 7 peças por espaço para caber a força bruta; com centenas de anúncios não há gabarito, e o resultado é o melhor entre os calculados, não o melhor do mercado.

## Profundidade

| | Peças juntas | Conjuntos calculados | Análise completa por espaço |
|---|---|---|---|
| Rápida | 2 | 120 | nenhuma |
| Inteligente | 3 | 400 | a peça que mais vale trocar |
| Profunda | 3 | 1.500 | as quatro que mais valem, com a curva de 12 atributos |

Nenhuma consulta sai daqui em profundidade nenhuma. Parar devolve o melhor até ali.

## Barra de andamento

Os marcos de `shared/andamento.ts` saem do tempo medido em 29/12/2026, em b20 (Body Armour e Ring 1) e b03 (Boots e Weapon 1). Análise rápida: 7 a 10 s, com 45 a 62% em montar a melhor peça e 14 a 20% nos pesos. Únicos: 4 a 18 s. Análise completa: 15 a 29 s, com 44 a 56% nas outras bases. Entre dois marcos a barra anda sozinha e desacelera, sem passar do seguinte. O número é uma estimativa do caminho andado, e não do tempo que falta.

## Retorno de cada atributo

A análise completa mede os atributos mais fortes do pior tier ao melhor (`mede`, em `analise.ts`) e classifica a curva: reta, retorno que cai, para num limite ou salta num ponto. Aparece em "Detalhes técnicos do conselho".

## Inteligência artificial

Avaliada e deixada de fora. Um modelo de linguagem não calcula melhor que o Path of Building, não garante a mesma resposta duas vezes e pediria enviar a build para fora ou baixar gigabytes. A explicação sai das próprias contas. Se um dia entrar, é opcional e com consentimento.

## Referências

- Raidbots, [Beware of stat weights](https://support.raidbots.com/article/66-beware-of-stat-weights)
- Ask Mr. Robot, [sobre pesos e otimização](https://blog.askmrrobot.com/?p=18111)
- Path of Building, `TradeQueryGenerator.lua` (MIT): mede cada atributo e monta a pesquisa por soma ponderada
