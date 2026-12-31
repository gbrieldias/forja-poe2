# Avaliar e melhorar peças

Desde a 0.27.0, o padrão de Melhorar equipamento é a aba Mercado, igual ao Path of Building (POB_TRADE_PARITY.md). O que está aqui vale para Melhorar uma peça, Pesquisa avançada, Comparar peça e o preço: modos da Forja, à parte.

Serve para qualquer build que o Path of Building calcule. Nada aqui supõe classe, habilidade ou tipo de arma.

## Três respostas

| | Pergunta | De onde vem |
|---|---|---|
| Valor de mercado | Quanto pedem por ele? | preço escrito no item, poe.ninja, ou busca no site oficial. Não olha para a build |
| Na sua build | Ajuda este personagem? | simulação no Path of Building, julgada pelo objetivo |
| Potencial de crafting | O que ainda dá para fazer? | dados de atributos do Path of Building: espaços livres, tiers, nível do item, o que cada moeda faz. Sem chance nem custo, que ele não calcula |

Waystone, tablet, relíquia, gema e moeda não entram em build: têm só valor de mercado.

## Objetivo

Cada build guarda o seu: 21 prontos (o de fábrica é "Recomendado pela Forja": metade dano, um quarto vida efetiva, um quarto maior golpe; e equilíbrio, dano por segundo, por uso, na rajada, contínuo, sobrevivência, vida, escudo, resistências, movimento, raridade e outros) ou próprio, com peso para cada uma das 29 medidas. O ganho é a média das variações com esses pesos. Medida que já é porcentagem conta em pontos.

**Mínimos:** "resistência a fogo não pode ficar abaixo de 75". Troca que quebra um mínimo ganha o selo próprio e vai para o fim da lista. Se a build já estava abaixo, só avisa.

## Melhorar uma peça

O equipamento em uso é a referência da comparação, e só. Os atributos dele não viram filtro: um atributo entra na pesquisa quando rende nesta build ou quando a pessoa pede para manter.

### O caminho da conta

Tudo em `main/src/builds/analise.ts`, com contas do Path of Building:

1. **Tirar a peça.** A build é calculada com o espaço vazio e com cada base lisa que cabe nele. A diferença diz o que a peça de hoje segura.
2. **O que é obrigatório** (`shared/otimiza.ts`, `exigencias`). Resistência marcada, atributo que faria algo desligar, Espírito e os mínimos do objetivo. O alvo nunca passa do que a build já tem. Quem já está com atributo faltando só precisa repor o que desligaria algo a mais.
3. **Sondar.** Cada atributo que o jogo permite na base é medido um a um, na peça lisa com o obrigatório coberto e, na análise completa, também na peça já montada.
4. **Papel de cada atributo**, sem tabela fixa: obrigatório, prioritário (rende metade do melhor ou mais), desejável (rende sozinho e junto), situacional, pouco relevante, incompatível.
5. **Montar** a melhor rara que o jogo permite, a de tiers médios e a de valores máximos. Cada uma é calculada inteira.
6. **Acertar os pesos** (`builds/pontos.ts`). O site soma peso vezes valor, uma reta, e a build não é uma reta. A Forja sorteia 3.000 raras em texto, calcula as que ficariam no topo, ajusta os pesos ao resultado e repete. Ficam os pesos cujas 20 primeiras deram o maior ganho calculado, e os medidos um a um também concorrem.
7. **O mínimo de pontos** sai de 36 raras sorteadas e calculadas: em que soma o ganho costuma passar do pedido. A tela mostra o quanto os pontos acompanham a conta.

### As pesquisas

| Pesquisa | O que procura |
|---|---|
| Recomendada pela Forja | o objetivo escolhido; é a do botão principal |
| Mais barata que já resolve | os poucos atributos que, com valor médio, já dão o ganho pedido |
| Mais dano, Mais defesa | um lado só |
| Dano e defesa juntos | pelo menos um atributo bom de cada lado |
| Outra base | a base que rende mais que a sua na melhor peça possível |
| Combinação que se multiplica | dois atributos que juntos rendem mais que a soma |
| Corrigir o ponto fraco | o que o diagnóstico achou |
| Parecida com a sua | complemento, para comparar; nunca é a principal |

Estratégia que não viraria pesquisa útil não aparece: a tela diz qual ficou de fora e por quê. Duas que pediriam o mesmo viram uma.

### Os modos

As cinco abas estão em FORJA_ADVISOR.md.

- **Conselheiro da Forja:** os planos, a ordem em que vale gastar e o diagnóstico. "Já à venda" é um item com preço, calculado; "Rara possível" é estimativa. As duas colunas nunca se misturam.
- **Melhorar uma peça:** o que a peça segura, o que a nova precisa trazer, o que rende, o que dá para perder, e as pesquisas.
- **Exigir atributos,** na Pesquisa avançada: prefixos e sufixos obrigatórios, com valor mínimo. Única ou anúncio sem eles sai da lista e dos planos (`temAtributo`, em `shared/otimiza.ts`).
- **Pesquisa avançada:** restrições, pesos, o que cada pesquisa pede e "Detalhes da análise".

O texto do conselho sai de regras fixas em `shared/recomenda.ts`. Sem IA: os mesmos números dão sempre a mesma frase.

- **Recomendada:** o maior ganho, a não ser que outra dê 85% dele ou mais por metade do preço ou menos.
- **Condicionada:** melhora, mas desliga algo ou quebra uma restrição. Diz o que resolver antes.
- **Situacional:** arma do conjunto que a habilidade não usa.
- **Só as que ninguém supera:** esconde a peça que perde de outra em dano, defesa e preço ao mesmo tempo.
- **Diagnóstico** (`shared/diagnostico.ts`): cada achado traz os números de onde saiu. Build sem problema recebe uma lista vazia.

### Os anúncios

1. **Únicos:** os que o poe.ninja lista na liga e cabem no espaço são simulados um a um, sem ninguém pedir. O preço é o médio.
2. **Buscar melhorias:** carrega a pesquisa oficial fora da vista, com os pesos no endereço, e traz os anúncios. "Ver no mercado" abre a janela. Se ela passar do tamanho que o site aceita, saem os atributos que menos rendem.
3. **As melhores primeiro:** o endereço não aceita ordem, e o site abre pelo menor preço. Um clique em "Sum", embaixo de um anúncio, ordena pelos pontos. Na busca sem janela é a Forja que clica, uma vez. Ela avisa se a página veio em outra ordem.
4. **Trazer para a Forja:** com a janela à vista, o botão nela, ou Ctrl+A e Ctrl+C no navegador. Cada anúncio é calculado inteiro, sem repetir.
5. **Por que a Forja recomenda este item:** o que sobe, o que cai, o que ele cobre e o que da sua deixa de existir.

- **Preferências** ficam gravadas em cada build, e as do lugar valem para a categoria.
- **A build mudou:** análise e anúncios são refeitos.
- **Nunca viram recomendação:** peça que quebra uma restrição, que sacrifica algo pedido ou que fica no conjunto de armas que a habilidade não usa.
- **Não lido não some:** aparece em "fora da conta", com o motivo.

### Tempo

A análise rápida de um espaço leva de 3 a 6 segundos, e a completa, de 12 a 20. Em "todas as peças" roda só a rápida, uma por vez, e a lista vai se enchendo. O que já foi medido não é medido de novo enquanto a build não mudar. Trocar de peça cancela a conta em curso.

### Antes e agora

A busca antiga fica em `tests/apoio/antigo.ts` só para comparar (`tests/integration/upgrade-antes.test.ts`). As duas recebem a mesma build e o mesmo mercado simulado de 20.000 raras, e as 20 primeiras de cada são calculadas inteiras:

| Build e peça | Ganho médio antes | Agora | Máximo antes | Agora |
|---|---|---|---|---|
| b20, peitoral | 16,7% | 23,6% | 29,0% | 29,3% |
| b13, luvas | 13,9% | 14,0% | 18,7% | 18,7% |
| b00, amuleto | 21,2% | 21,5% | 27,8% | 27,8% |
| b22, arma | 50,1% | 50,5% | 62,5% | 62,5% |

Com uma rara comum em uso, as duas empatam. A diferença aparece quando atributos se multiplicam. No peitoral, 12 peças acima da média antiga entraram na primeira página; a busca antiga deixava todas passarem no filtro, mas longe do topo. O mercado simulado não tem preço e não diz o que está à venda hoje.

## O que trocar primeiro

`shared/ordem.ts` decide, `Forja.ordemTroca` mede. Cada espaço em uso recebe uma rara do mesmo esforço: dois prefixos e dois sufixos, no menor valor do melhor tier até o nível 75, mais o que a peça segura de resistência, Espírito e atributos.

- **Momento:** com cinco mapas de nível 78 ou mais no registro, `gargalo` (shared/farm.ts) diz o que segura. Defesa: EHP 2, maior golpe 0,5, dano 1. Dano: dano 2, EHP 1. Raridade: 0,75 com dano e EHP em 1. A raridade que a pessoa já tem pesa 0,25 até a meta de farm.json. Resistência abaixo do mínimo pesa 0,5, e caos fraco 0,25. São critério da Forja.
- **Ordem:** ganho de 3% ou mais, e as que tiram 5% ou mais de algo que pesa vêm depois das que só somam. O que quebra a build nunca é recomendado.
- **Runas:** encaixe vazio a partir de 1%, troca a partir de 2%. Runa presa, com limite ou de nível maior que o do personagem fica de fora.

## Resistência mínima

A linha "Não diminuir as resistências abaixo de" tem fogo, frio, raio e caos, cada um com a sua marca e o seu mínimo, gravados na build. Peça que derruba uma resistência marcada abaixo do mínimo é reprovada, por mais dano que dê. Quem já está abaixo só não pode piorar.

- **Fogo, frio e raio** vêm marcados em 75% (o valor de início se muda em Ajustes).
- **Caos** vem desmarcado, porque poucas builds chegam a 75%. Ao marcar, o mínimo começa no que a build tem hoje, até 75%: a troca não pode fazer perder. Dá para pôr outro valor.
- Resistência desmarcada que cai não reprova, mas aparece como aviso.

Quanto a peça nova precisa trazer sai de uma conta com uma peça lisa no lugar: é o que falta para cada resistência voltar ao mínimo. Isso entra na rara sugerida e vira exigência na busca do site, com o total de cada resistência da peça. A tela mostra o que está sendo exigido.

## Filtros da busca por categoria

`dados/categorias.json` diz, para cada categoria, o que já vem marcado: DPS da arma, defesas, tier da waystone, nível e qualidade da gema, nível da base sem atributos. Entre os atributos, vale tier alto e o que o mercado costuma procurar naquela categoria. Categoria fora do arquivo funciona com os filtros à mão.

**Limite:** o programa não consulta os anúncios sozinho, porque a GGG não abriu essa consulta (API_GGG.md). O formato da página copiada foi testado com exemplos, não com uma cópia real do site. O programa não compra nem manda mensagem.
