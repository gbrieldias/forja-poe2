# Contas

Vêm do Path of Building 0.28.1. As poucas que são da Forja estão em [O que a Forja acrescenta](#o-que-a-forja-acrescenta).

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

Outra build conferida em 29/12/2026 (Ice Shot nível 20): 48.820 no jogo e 45.217 na conta (−7,4%), sem a diferença explicada. Por isso o DPS lido ou digitado vira o ponto de partida.

O painel do jogo só conta o que está ativo na hora. Rage, cargas, banner e condições de luta que vieram ligados numa build importada ficam fora do DPS no jogo até a pessoa escolher, e seguem na conta contra o inimigo. Em 40 builds públicas, 31 mostravam um número diferente por isso, até 20 vezes maior.

### O número do painel, quando não é o DPS da Forja (0.19.0)

O DPS da Forja conta o que a pessoa marcou em "Variáveis do dano". O painel do jogo não tem como contar parte disso. Desde a 0.25.4, o número em destaque em todas as telas é o do painel (`noPainel`, em `motor.lua`; `loja.dps()` na tela), com o golpe, a velocidade e o crítico que ele mostra. O DPS com tudo o que foi marcado vem ao lado, com o nome "Na luta" (`naLuta`, em `shared/tela.ts`), e só quando é outro número. As comparações de peça e os cálculos extras partem do DPS na luta, e a tela diz isso. O quadro "Igual ao jogo" compara com o painel. O que o painel não conta:

- **Ambush e estado do inimigo** (High Alert, chão, Undead, Demon, Blood Boil) e o dano por ter andado 2 m (Momentum) ficam de fora.
- **Dano por uso:** nas habilidades que o jogo marca com `base_skill_show_average_damage_instead_of_dps`, como Shroud, o painel escreve o dano de um uso, e não por segundo.
- **Crescendo:** a velocidade que ele dá só aos golpes que não são o final não entra no painel. No DPS da Forja, entra.

Conferido em 29/12/2026 com uma build, 10 Purple Flames, sem Ambush:

| Habilidade | Jogo | Forja |
|---|---|---|
| Impaling Blade | 27.209 | 27.164 (−0,2%) |
| Shroud, por uso | 7.821 | 7.809 (−0,2%) |
| Shadow Assault | 57.733 | 57.593 (−0,2%) |
| Nightmare | 27.517 | 24.859 (−9,7%) |
| Blade of Night | 71.346 | 62.646 (−12%) |

As duas últimas ainda não têm explicação confirmada. Em Nightmare, dois níveis a mais do que a Forja leu dão 27.501.

### Velocidade de flecha e dano com arco

Feathered Fletching diz "Increases and Reductions to Projectile Speed also apply to Damage with Bows". O Path of Building 0.28.1 procura essa velocidade sem dizer que é flecha, e "increased Arrow Speed" fica de fora. A Forja soma essa linha. Conferido em 29/12/2026 com uma Deadeye de Ice Shot nível 20, trocando só a aljava: o painel do jogo mostra 50.969 e a conta dá 50.647; com a outra, 48.820. Fogo, frio, raio e caos por acerto saem iguais aos do jogo. A diferença de 0,6% está toda no dano físico, equivale a 1% do dano como físico extra, e a origem dela não foi achada: nada foi somado por conta disso.

A mesma build nas versões anteriores, todas com o painel do jogo em 50.969 e a troca de aljava valendo +4,4%:

| Versão | DPS no jogo | Troca da aljava |
|---|---|---|
| 0.6.0 e 0.14.0 | 60.925 (somava a Freezing Mark) | −1,1% |
| 0.15.0 e 0.16.0 | 47.905 | −1,1% |
| 0.16.1 | 50.647 | +4,6% |

### De onde sai a Rage

A tela do jogo mostra o DPS da habilidade, não a Rage. Com o DPS e o nível lidos no F8, a conta é refeita de 0 até o máximo da build, e fica a quantidade que chega no número: até 1% de diferença em zero e no máximo. No meio a Forja só pergunta: quase todo número entre os dois extremos fecha com alguma Rage, e um suporte faltando passava por Rage. Conferido com a leitura real de 24/12/2026: 192.488 no jogo dá Rage 44 de 44 (193.104 na conta).

- Só vale para habilidade com o mesmo nível na tela e na build, e em que a Rage muda o dano em mais de 2%.
- Uma carga ou um efeito ativo também muda o DPS. Se nenhuma Rage explica o número, nada muda. Se por acaso alguma explicar, a Forja não tem como saber: por isso ela diz o que achou e o número continua editável.

## O que comprar

- **Únicos:** os que o poe.ninja lista na liga, cada um simulado inteiro no espaço, com o valor do meio de cada atributo que varia e sem runas. Preço médio da mesma base, sem corrupção.
- **Rara possível:** uma peça montada com atributos que o jogo permite na base, até três prefixos e três sufixos. São três contas inteiras: no menor valor do melhor tier, nos tiers do meio e nos valores máximos.
- **Peso de cada atributo:** o ganho medido dividido pelo valor em que ele foi medido, corrigido pelas raras que ficariam no topo da pesquisa (ITEM_OPTIMIZER.md). O peso só acha candidatos; quem julga é a conta da peça inteira.
- **Mínimo de pontos:** reta entre pontos e ganho em 36 raras sorteadas e calculadas, no ganho pedido, com folga do tamanho do erro dela.
- **Regras da Forja, não do Path of Building:** os pesos do objetivo "Recomendado pela Forja" (dano 1, vida efetiva 0,5, maior golpe 0,5) e a troca do maior ganho por um que dê 85% dele por metade do preço.
- **Troca:** alguma medida com peso no objetivo cai 5% ou mais.
- **Várias peças juntas:** todas vestidas de uma vez, numa conta só do Path of Building. É igual a vestir uma a uma, e tem teste. O ganho nunca é a soma dos ganhos.
- **Previsão dos conjuntos:** estimativa da Forja que só escolhe quais calcular. Nunca aparece na tela (OPTIMIZATION_ENGINE.md).
- **Cortes dos planos:** 50%, 85% e 99,5% do maior ganho, e 70% dele por um décimo do preço, critério da Forja (RECOMMENDATION_ENGINE.md).

## Perigo da Waystone

Cada modificador que o Path of Building sabe calcular entra na conta dele: dano extra por elemento, dano, crítico, penetração, máximo de resistência, recuperação. O resultado é quantos golpes a build aguenta a menos. A partir de 15% a menos é cuidado e, de 35%, perigo: esses cortes são da Forja. O que não vira número (velocidade, veneno, chão com efeito) aparece como aviso em texto. Modificador desconhecido impede o "pode fazer".

## Dados lidos da tela

O nível mostrado no jogo já tem os bônus das peças. O programa testa os níveis de gema no Path of Building até achar o que dá esse valor, e guarda o da gema: trocar de peça continua mudando o nível certo. Se nem uma gema de nível 21 chega no valor lido, falta na build uma peça que dá nível: a conta usa o nível do jogo e tenta de novo a cada peça registrada.

## Limites

- **Conjunto de armas guardado:** o Path of Building conta sempre ligado o que a arma do outro conjunto concede, como uma aura, uma maldição ao bloquear ou um efeito de carga. No jogo isso depende de trocar de conjunto. A Forja mostra o ganho, avisa e não recomenda a compra.
- **Peça que muda o que as mãos podem segurar:** luvas com Giant's Blood, por exemplo. Ao trocá-las de verdade o Path of Building solta a segunda mão; na simulação ela fica. Numa build de teste a vida efetiva ficou em 17.063 simulada contra 15.085 vestida.
- Os combates mudam apenas o inimigo. Rage e cargas são as que a pessoa escolheu; o resto fica como veio na build. Sem opção definida, o Path of Building assume chefe pináculo.
- Efeito de cada atributo: retira-se um por vez. Eles se multiplicam, então a soma não fecha com o total.
- Um atributo não reconhecido fica fora da conta e é listado.
- "Vida efetiva" é o `TotalEHP` do Path of Building.
- O DPS foi comparado com a tela do jogo em duas builds só.

## Medidas e ganho

As 29 medidas de `shared/objetivos.ts` são números do Path of Building, sem conta nova, fora o Ambush completo e as estimativas de Herald e Archon of Chayula, descritos abaixo. Com ele no objetivo, cada atributo é medido pelo mesmo cálculo da peça inteira. O ganho no objetivo é só a média das variações com os pesos da pessoa. "Dano das outras habilidades" soma o dano de cada habilidade da build e só é calculado quando o objetivo pede.

## Valor estimado de um item

Não é conta do Path of Building nem olha para a build. Sai dos anúncios que a pessoa trouxe (`estima`, em `shared/anuncios.ts`), pela regra do Guia do Exilado 0.12 (MIT):

- **Um preço por vendedor**, o mais baixo dele, em Divine Orb pela cotação em uso (API_GGG.md). Moeda sem cotação não entra; se for a maioria, não há estimativa.
- **Isca:** com mais de 3 vendedores, o preço abaixo da metade do seguinte sai. No máximo dois.
- **Valor:** o do meio entre os dez mais baratos que sobram. **Faixa:** do mais barato até três quartos deles.
- **Confiança:** alta com 8 vendedores ou mais, 20 anúncios no site e a faixa até o dobro; média até quatro vezes; baixa acima disso; com menos de 4 vendedores, dados insuficientes.

São os preços pedidos, não os pagos. Os limites (metade, 8, 20, dobro) são regras práticas, não medidas em vendas de verdade.

## O que a Forja acrescenta

O Path of Building não lê parte dos efeitos da 1.0. Estas contas são da Forja, por cima dele (`suplemento.lua`, `ambushDe` e `poeChayula`, em `motor.lua`):

- **Ambush:** ataque que sai do Stealth. Com a opção ligada em Resumo, valem dano, chance de crítico, dano crítico e imobilização "with Ambushing Skills" e 2% mais dano por ponto de Darkness (30 de base, mais "Maximum Darkness").
- **Peso de cada ponto de Darkness:** "count as consuming N% increased amount of Darkness" (passivas e Grim Bargain) somam entre si e aumentam os 2%. Os 30% a menos do Dark Torture multiplicam à parte.
- **Efeitos que só valem em Ambush:** dano Lucky, Bleeding, Poison, Wither de adaga e Lunaris Boost dos Strikes (todo o físico vira frio e 100% mais acúmulo de Freeze). "With this weapon" vale só para a mão daquela arma. Para o Lucky, a Forja troca na memória uma consulta do Path of Building que não separava as mãos.
- **Joia de raio** que concede qualquer uma dessas linhas às passivas em volta.
- **Ambush completo:** o golpe (o próprio de Ambush ou o Final Strike), mais o Corrupted Blood que ele deixa, mais a explosão do Engulf in Darkness. O Corrupted Blood conta de qualquer peça e das passivas, como Weapon Mastery: Malice, com o valor em que o atributo saiu, e só do conjunto de armas em uso. "With this Weapon" vale só para a parte do golpe que sai daquela arma. É dano de uma vez, não DPS.
- **Herald of Chayula (estimativa):** o jogo diz "Deals 1 Chaos damage per Decay Consumed". O dano base da explosão é acertos × Decay por acerto (4 no nível 1, 108 no 20, 121 no 21) × "Decay inflicted" da build. O resto, de crítico a resistência do inimigo, é a conta do Path of Building. São dez acertos até a pessoa mudar: é o ponto em que o jogo mostra o inimigo cheio de Decay. É o dano de uma explosão, não DPS. Não entram: o Decay que outras habilidades deixam, quanto dele já tinha acabado, e as explosões em cadeia.
- **Archon of Chayula (estimativa):** 20% mais dano físico e de caos, mais o da qualidade. No tornado vale sempre; nas outras habilidades, só com "Archon of Chayula ativo" ligado em Resumo. O dano de um acerto do tornado é do Path of Building; a Forja mostra o DPS de um tornado que acerta a cada 0,2 s sem parar. Não entram: dois tornados juntos, o tempo sem Archon e o Withered que ele pode deixar.
- **Estimativa não escolhe a principal:** na detecção automática, essas duas só contam se nenhuma outra habilidade causar dano. A regressão, que compara com os números puros do Path of Building, roda sem elas.
- **Suportes de habilidade dada por passiva ou peça:** o Path of Building cria o grupo dela sem suportes; os que a pessoa montou vão para lá.
- **Maldição que não alcança o inimigo:** pelo nível da gema, ela sai da conta.
- **Ficou fora da conta:** linhas que ninguém calcula, suportes sem efeito e contas que falharam aparecem no Resumo. As que falam de dano vêm antes.

As regras de Ambush, Darkness e Lunaris Boost vêm dos textos do próprio jogo que o Path of Building traz. O Exilewright chega à mesma regra para dano, crítico e Darkness (lido em 27/12/2026), e a troca do Lucky é a mesma de uma mudança aberta no projeto do Path of Building (PathOfBuildingCommunity/PathOfBuilding-PoE2#2770). Falta conferir com números vistos no jogo.

### Linhas e gemas que o Path of Building não lê

Cada regra sai do texto do jogo e usa os números do Path of Building; não há valor inventado. Se ele passar a ler uma delas, a gema dele vale sozinha e a linha nossa sai de `suplemento.lua`.

- **Valem sempre:** "damage with Shades", só no golpe que a própria Shade dá, como o de Nightmare; Fragment Skills (dano, área, projéteis, Freeze); habilidades que criam Fissures (dano, duração); dano de Chaos contínuo por Chaos Resistance; dano de magia por Spirit livre e regeneração de Mana por Spirit reservado; fogo de maça convertido em frio; projétil extra de arco; resistência sem penalidade de área; e os suportes Combo Finisher, Meginord's Pride e Multithrow. O Long Fuse vale só na parte da habilidade que detona, não no impacto.
- **Dependem da luta:** Boost, Empowered, Frenzy ou Power Charge gasta, Pinned, Immobilised, High Alert, chão Ignited, Chilled, Shocked e Jagged, inimigo Undead ou Demon, Blood Boil, Parry, Infusion guardada, corpo consumido, Detonator, planta Overgrown, lacaio renascido, Glory gasta, magias, ataques, Warcries e recargas diferentes, e outras. Ficam em zero até você marcar em Resumo, no quadro "Variáveis do dano", e só aparece a opção que alguma linha da build usa.
- **O que a quantidade quer dizer:** "for each different", "per" e "up to" seguem a linha: o valor vezes a quantidade que você pôs, parando no limite escrito nela.
- **Withered que enfraquece o inimigo** usa os acúmulos de Withered do cenário.

Cada linha tem um teste em `casos.rs`: ou dá o mesmo resultado de uma linha equivalente que o Path of Building lê, ou o dano sobe o que o texto promete. Nenhuma foi conferida com números vistos no jogo.

`node ferramentas/falta.mjs <saída.json>` lista tudo o que continua sem leitura, e em quantas builds públicas aparece.

**Ainda sem conta:** Impale; ecos do Ancestral Boost; tempo que o inimigo passa em Heavy Stun; dano "unlucky" do inimigo; quebra de armadura no Ambush; ecos das Shades; Final Strike usado duas vezes; Necrotic Poison do Lethal Venom; dano que vem da arma arremessada, do Master at Arms. Quando a build tem um deles, a linha aparece entre as que ficaram de fora.

O Engulf pede que o alvo morra, fique imobilizado ou que o efeito seja consumido: o total supõe que ele explode. Sozinho, ele aparece como dano de uma explosão, e não por segundo: o Path of Building o multiplicaria pelos ataques por segundo. Conferido com a tela do jogo em 28/12/2026: fogo, frio, raio, chance e dano de crítico batem; o caos segue o número de Flames of Chayula ativas. Com duas armas, a tela do jogo mostra a média das mãos. A Forja, por escolha do usuário (28/12/2026), conta só a mão da arma que traz "Trigger Engulf In Darkness on Hit with Chaos Skills", e a tela diz isso; se as duas trazem, vale a média. O Engulf que vem de uma gema, como Blade of Night, continua com as duas.

### Craft: a chance e o custo de cada forma

O Path of Building não calcula craft. Estas contas são da Forja, em `dados/craft/craft.lua` (a partir de uma peça) e `dados/craft/melhores.lua` (por situação da peça), e a tela diz que são estimativas.

- **O que pode cair** vem das tabelas do Path of Building: modificadores da base, nível, família e Desecrated. O peso real não é público: todos valem igual.
- **Chance de um sorteio:** os tiers que servem, divididos por tudo o que pode cair com aquele nível de item e aquele mínimo da currency. Modificadores da mesma família não convivem.
- **Custo médio:** custo de uma tentativa dividido pela chance, mais a limpeza de cada erro. Não inclui a base.
- **Travar:** a Fracturing Orb escolhe um entre 4 modificadores, 1 em 4. Cada erro recomeça.
- **Chaos repetido:** a peça tem 4 modificadores; sai um ao acaso e entra outro em qualquer lado com vaga. A conta segue quantos há em cada lado até a chance parar de mudar.
- **Essences** vêm da tabela do Path of Building. As que dão um atributo sorteado ficam de fora.

As fórmulas de `melhores.lua` foram conferidas em 29/12/2026 contra sorteios simulados com as mesmas regras, em daggers, anéis e focus: diferença além do acaso de até 1,1%. Isso confere a conta, não os pesos do jogo.

## Exemplo conferido

Build de teste com Eviscerar (duas espadas grandes), trocando só a arma da mão principal:

| Espada | Dano por segundo | Contra a atual |
|---|---|---|
| 850 de DPS físico, +5 nas skills corpo a corpo | 198.233 | +23,5% |
| 954 de DPS físico, +3 | 181.746 | +13,2% |
| 954 de DPS físico, +5 | 210.918 | +31,4% |

Nesta build os dois níveis valem mais que 100 de DPS na arma. Em outra build pode ser o contrário. Teste: `tests/integration/eviscerar.test.ts`.
