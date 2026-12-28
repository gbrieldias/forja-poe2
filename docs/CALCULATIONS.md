# Contas

Vêm do Path of Building 0.28.1, fora as poucas que ele ainda não faz, descritas aqui e marcadas na tela como da Forja.

## O número principal

O Path of Building marca algumas skills como "mostrar dano médio" porque não há frequência conhecida. Nelas o número combinado dele não é por segundo. O programa separa:

| Nome na tela | Quando | Valor |
|---|---|---|
| DPS estimado | skill comum | `CombinedDPS` |
| DPS contínuo | marcada, e o dano ao longo do tempo supera o de um uso | `TotalDotDPS` |
| Dano por uso | marcada, nos outros casos | `CombinedDPS`, sem chamar de DPS |

"Antes" e "depois" usam sempre o mesmo tipo. Em "Dano por uso", velocidade de ataque não aumenta o número. Gritos de guerra usam o modo médio do Path of Building, não o golpe máximo.

## Simulação

A peça é trocada só no cálculo; a build não muda. Depois verifica-se se a segunda mão ainda é permitida e, se não for, recalcula-se sem ela. Habilidade concedida pela peça que sai conta como perdida, e a da peça que entra passa a valer, com o nível dela. Até a 1.4.0 o bônus da habilidade que saía continuava na conta: numa build de Comet a diferença era de 15%.

Arma nova entra no espaço de verdade durante a conta. Pelo caminho de substituição do Path of Building, trocar a arma de um conjunto tirava também a segunda mão do outro, e cetro contava como arma de duas mãos: a própria arma, comparada com ela mesma, dava até 100% de perda. Achado pela matriz de builds na 1.2.0.

## DPS no jogo

É a conta do Path of Building no modo de combate dele, sem inimigo e só com golpes, que é o que a tela de habilidades do jogo mostra. O ganho em % continua sendo contra o inimigo escolhido.

Conferido em 25/12/2026 com uma build (Eviscerate nível 32, Rage 44 de 44):

| | Jogo | Forja |
|---|---|---|
| DPS | 192.488 | 193.104 (+0,32%) |
| Dano médio por golpe | 103.488 | 103.637 (+0,14%) |

Quando cada uso bate com as duas armas, como o Eviscerate, o Path of Building conta os dois golpes no DPS desde a 0.28. A tela do jogo mostra a média deles, então este número fica pela metade do outro.

Outras builds não foram comparadas com o jogo. Rage e cargas começam no que veio da build, ou em zero, como no Path of Building.

### De onde sai a Rage

A tela do jogo mostra o DPS da habilidade, não a Rage. Com o DPS e o nível lidos no F8, a conta é refeita de 0 até o máximo da build, e fica a quantidade que chega no número: até 1% de diferença em zero e no máximo, até 1,5% no meio. Conferido com a leitura real de 24/12/2026: 192.488 no jogo dá Rage 44 de 44 (193.104 na conta).

- Só vale para habilidade com o mesmo nível na tela e na build, e em que a Rage muda o dano em mais de 2%.
- Uma carga ou um efeito ativo também muda o DPS. Se nenhuma Rage explica o número, nada muda. Se por acaso alguma explicar, a Forja não tem como saber: por isso ela diz o que achou e o número continua editável.

## O que comprar

- **Únicos:** os que o poe.ninja lista na liga, cada um simulado inteiro no espaço, com o valor do meio de cada atributo que varia e sem runas. Preço médio da mesma base, sem corrupção.
- **Rara sugerida:** a base da peça em uso (ou uma do mesmo tipo que aceite atributos) com os que mais rendem no objetivo, de dois até seis, no máximo três prefixos e três sufixos, no menor valor do melhor tier. Para no primeiro conjunto que alcança o ganho pedido sem sacrificar nada.
- **Mínimo da busca no site:** pontos da peça montada, menos o ganho real dela, mais o ganho pedido. Medido em nove espaços de uma build: nas peças em que todo atributo tem filtro no site, o previsto ficou a até 1,5 ponto do real. Com um atributo sem filtro, ele prevê de 4 a 12 pontos a menos do que a peça dá. É uma estimativa: o valor exato sai ao colar o anúncio.
- **Troca:** alguma medida com peso no objetivo cai 5% ou mais.

## Dados lidos da tela

O nível mostrado no jogo já tem os bônus das peças. O programa testa os níveis de gema no Path of Building até achar o que dá esse valor, e guarda o da gema: trocar de peça continua mudando o nível certo.

## Limites

- **Conjunto de armas guardado:** o Path of Building conta sempre ligado o que a arma do outro conjunto concede, como uma aura, uma maldição ao bloquear ou um efeito de carga. No jogo isso depende de trocar de conjunto. A Forja mostra o ganho, avisa e não recomenda a compra.
- **Peça que muda o que as mãos podem segurar:** luvas com Giant's Blood, por exemplo. Ao trocá-las de verdade o Path of Building solta a segunda mão; na simulação ela fica. Numa build de teste a vida efetiva ficou em 17.063 simulada contra 15.085 vestida.
- Os combates mudam apenas o inimigo. Rage e cargas são as que a pessoa escolheu; o resto fica como veio na build. Sem opção definida, o Path of Building assume chefe pináculo.
- Efeito de cada atributo: retira-se um por vez. Eles se multiplicam, então a soma não fecha com o total.
- Um atributo não reconhecido fica fora da conta e é listado.
- "Vida efetiva" é o `TotalEHP` do Path of Building.
- O DPS foi comparado com a tela do jogo em uma build só.

## Medidas e ganho

As 29 medidas de `shared/objetivos.ts` são números do Path of Building, sem conta nova, fora o Ambush completo e as estimativas de Herald e Archon of Chayula, descritos abaixo. Com ele no objetivo, cada atributo é medido pelo mesmo cálculo da peça inteira. O ganho no objetivo é só a média das variações com os pesos da pessoa. "Dano das outras habilidades" soma o dano de cada habilidade da build e só é calculado quando o objetivo pede.

## O que a Forja acrescenta

O Path of Building não lê parte dos efeitos da 1.0. Estas contas são da Forja, por cima dele (`suplemento.lua`, `ambushDe` e `poeChayula`, em `motor.lua`):

- **Ambush:** ataque que sai do Stealth. Com a opção ligada em Resumo, valem os aumentos "with Ambushing Skills" e 2% mais dano por ponto de Darkness (30 de base, mais "Maximum Darkness").
- **Ambush completo:** o golpe (o próprio de Ambush ou o Final Strike), mais o Corrupted Blood que ele deixa, mais a explosão do Engulf in Darkness. "With this Weapon" vale só para a parte do golpe que sai daquela arma. É dano de uma vez, não DPS.
- **Herald of Chayula (estimativa):** o jogo diz "Deals 1 Chaos damage per Decay Consumed". O dano base da explosão é acertos × Decay por acerto (4 no nível 1, 108 no 20, 121 no 21) × "Decay inflicted" da build. O resto, de crítico a resistência do inimigo, é a conta do Path of Building. São dez acertos até a pessoa mudar: é o ponto em que o jogo mostra o inimigo cheio de Decay. É o dano de uma explosão, não DPS. Não entram: o Decay que outras habilidades deixam, quanto dele já tinha acabado, e as explosões em cadeia.
- **Archon of Chayula (estimativa):** 20% mais dano físico e de caos, mais o da qualidade. No tornado vale sempre; nas outras habilidades, só com "Archon of Chayula ativo" ligado em Resumo. O dano de um acerto do tornado é do Path of Building; a Forja mostra o DPS de um tornado que acerta a cada 0,2 s sem parar. Não entram: dois tornados juntos, o tempo sem Archon e o Withered que ele pode deixar.
- **Estimativa não escolhe a principal:** na detecção automática, essas duas só contam se nenhuma outra habilidade causar dano. A regressão, que compara com os números puros do Path of Building, roda sem elas.
- **Suportes de habilidade dada por passiva ou peça:** o Path of Building cria o grupo dela sem suportes; os que a pessoa montou vão para lá.
- **Maldição que não alcança o inimigo:** pelo nível da gema, ela sai da conta.
- **Ficou fora da conta:** linhas que ninguém calcula, suportes sem efeito e contas que falharam aparecem no Resumo. As que falam de dano vêm antes.

O Engulf pede que o alvo morra, fique imobilizado ou que o efeito seja consumido: o total supõe que ele explode.

## Exemplo conferido

Build de teste com Eviscerar (duas espadas grandes), trocando só a arma da mão principal:

| Espada | Dano por segundo | Contra a atual |
|---|---|---|
| 850 de DPS físico, +5 nas skills corpo a corpo | 198.233 | +23,5% |
| 954 de DPS físico, +3 | 181.746 | +13,2% |
| 954 de DPS físico, +5 | 210.918 | +31,4% |

Nesta build os dois níveis valem mais que 100 de DPS na arma. Em outra build pode ser o contrário. Teste: `tests/integration/eviscerar.test.ts`.
