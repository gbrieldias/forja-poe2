# Recomendação e explicação

Regras fixas em `main/src/builds/conselheiro.ts` e `shared/explica.ts`. As mesmas contas dão sempre a mesma frase.

## O que pode virar recomendação

Um conjunto só entra em plano se foi calculado inteiro e:

1. não derruba resistência marcada, atributo que algo usa, nem outra regra escolhida;
2. não aumenta a falta de Espírito, mesmo em quem já estava sem;
3. não piora em 5% ou mais algo que o objetivo pede, nem o DPS da tela do jogo. Isso é troca, não melhora: só aparece em "Mais dano" ou "Mais sobrevivência", com o aviso;
4. tem preço e cabe no limite;
5. dá o ganho mínimo pedido.

Se nada passa, a tela diz para guardar a currency.

## Os planos

| Plano | Critério |
|---|---|
| Econômico | o mais barato com pelo menos 50% do maior ganho |
| Recomendado | o mais barato com pelo menos 85%. Se outro der 70% do ganho dele por um décimo do preço, é esse, desde que o primeiro custe mais de 1 Divine |
| Máximo | o mais barato com 99,5% |
| Mais dano, Mais sobrevivência, Dano e defesa juntos | o melhor de cada lado, se for outra compra |
| Uma, duas ou três peças | a melhor de cada tamanho, só quando ganha da menor por mais de 0,25 ponto |

Os cortes são critério da Forja, e a tela diz o de cada plano. A troca por um décimo do preço entrou depois de um caso real: sem limite de gasto, um único de 560 Divine puxava a recomendação para +93%, quando 4,5 Divine davam +69%.

## De onde sai cada frase

Os conjuntos escolhidos, e todos os pedaços deles, são calculados de novo com o número da tela do jogo.

- **Papel de cada peça:** o ganho dela sozinha e o que o plano perde sem ela.
- **Só entra com outra:** sozinha ela é reprovada; a frase cita o motivo.
- **Somar daria X, juntas dão Y:** aparece com 1 ponto ou mais de diferença.
- **Ordem de vestir:** a que mantém a build funcionando em todos os passos. Se não existir, a tela manda vestir tudo de uma vez.
- **Onde parar de gastar:** o primeiro valor que já dá 90% do maior ganho, se custar até 70% do mais caro.
- **Fortes, mas só acompanhadas:** peças reprovadas sozinhas que dariam mais que o melhor plano. "Onde repor" monta raras em até seis espaços junto com ela, e cria a pesquisa que já pede o que falta.

## Cenários de inteligência

| Cenário | Teste |
|---|---|
| 1. Melhor peça sem nada da atual | `upgrade` 1 |
| 2. Tirar resistência que sobra | `upgrade` 2 |
| 3. Parece melhor e prejudica a habilidade | `upgrade` 4, `upgrade-builds` 5 |
| 4. Base alternativa | `upgrade` 6 |
| 5. Único melhor que as raras | `upgrade` 7 |
| 6. Piores sozinhas, melhores juntas | `conselheiro` (duas peças), `conselho` 2 |
| 7. Barata com quase o mesmo ganho | `conselheiro` (orçamento) |
| 8. Mesma peça, builds diferentes | `upgrade-builds` 9 |
| 9. Perto de um salto | `conselheiro` (forma da curva; a força que uma peça pede) |
| 10. Atributo repetido ou sem efeito | `conselheiro` (repetido; linha sem efeito) |
| 11. Mana que não se sustenta | `upgrade`, diagnóstico |
| 12. Sobrevivência | `upgrade` 8 |
| 13, 14, 16. Lacaios, dano contínuo, dois conjuntos de armas | `conselho-builds` |
| 15. Várias habilidades | objetivo "outras habilidades", na matriz de builds |
| 17. Compensar em outra peça | `conselho` 3 |
| 18. Nada vale a pena | `conselheiro`, `conselho` 4 |
| 19. Guardar a currency | `conselheiro` (onde parar) |
| 20. A regra antiga descartava a melhor | `conselho` 2 |

O cenário 9 foi provado só com contas simples: nenhuma build pública testada tinha um salto natural.
`conselho-builds` veste as peças do plano uma a uma e confere que o número final é o prometido.
