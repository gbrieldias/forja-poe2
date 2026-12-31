# Conselheiro

A tela Melhorar equipamento tem cinco abas. A primeira, Upgrader, está em POB_TRADE_PARITY.md; as outras respondem a uma pergunta cada.

| Aba | Pergunta |
|---|---|
| Conselheiro | O que troco primeiro, com o dinheiro que tenho, e por quê? |
| Melhorar uma peça | O que esta peça precisa ter, e o que há à venda? |
| Corrigir minha build | O que está fraco, faltando ou sobrando? |
| Pesquisa avançada | Quero exigir atributos, mudar pesos, base e restrições, e ver todas as contas |

## As três indicações

`indica`, em `shared/recomenda.ts`, escolhe o que aparece no alto da aba:

1. As peças do plano de compra recomendado: já calculadas juntas, com preço e dentro do orçamento.
2. Os espaços em que uma rara comum já daria o ganho mínimo pedido. O ganho é estimado e o preço só vem com a busca.

Espaço que só melhora com uma rara quase perfeita não entra. Sem nada que passe, a tela diz que não encontrou, e não preenche. O resto do Conselheiro (planos, compras, peças presas, ordem, diagnóstico, profundidade e "Não trocar") fica em "Ver a análise completa".

## O caminho

1. A build é calculada, e cada espaço passa pela análise rápida (ITEM_OPTIMIZER.md). A lista "O que melhorar primeiro" vai se enchendo.
2. Os únicos com preço no poe.ninja são calculados. Os que sozinhos quebram algo ficam guardados para os conjuntos.
3. Os planos saem sozinhos com o que já está na Forja (OPTIMIZATION_ENGINE.md).
4. A pessoa clica em Buscar numa peça. **Uma pesquisa por clique**; o Conselheiro nunca dispara várias.
5. Os anúncios são calculados, e os planos, refeitos.

## Onde está cada parte

| Parte | Arquivo |
|---|---|
| Vestir vários itens numa conta | `F.conjuntos`, em `ajudante/crates/motor/src/motor.lua` |
| Escolher os conjuntos | `shared/combina.ts` |
| Regras, conferência e explicação de cada plano | `main/src/builds/conselheiro.ts` |
| Repor o que falta em outro espaço | `compensa`, em `main/src/builds/forja.ts` |
| Diagnóstico | `shared/diagnostico.ts` |
| Do que a build vive | `main/src/builds/passos.ts`: um aumento por vez, build inteira refeita |
| Frases | `shared/explica.ts` |
| Tela | `renderer/src/app/features/conselheiro.ts` e `core/conselheiro.ts` |

## Limites

- Só conhece os únicos com preço médio e os anúncios que a pessoa trouxe. Não promete o melhor do mercado inteiro.
- Até 400 peças na disputa e três trocas por plano. Runas e jewels ficam fora dos conjuntos.
- Anúncio sem preço, ou em moeda sem cotação, não entra em plano.
- A primeira análise de todas as peças leva perto de dois minutos num personagem completo.
- "Não trocar" e a profundidade valem até fechar a Forja.
