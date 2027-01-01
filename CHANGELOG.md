# Mudanças

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e as versões, o [SemVer](https://semver.org/lang/pt-BR/).

## 0.34.1 (01/01/2027)

- Corrigido: "Ver no mercado" pedia ao site linha de runa, de implícito e de encanto como se fosse atributo comum, e a peça não aparecia. Agora a Forja guarda o tipo que a página marca em cada linha, no mesmo clique que traz a lista, e pede cada uma no tipo certo (`main/src/trade/origens.ts`). Peça trazida antes vai com todos os tipos em que a linha pode estar.
- Peça com atributos que a página mostrou sem o nome não é mais pesquisada como item Normal.

## 0.34.0 (01/01/2027)

- **O que priorizar em cada aba do Atlas:** 32 prioridades, com nome pelo resultado (mais currency, mais itens, subir de nível), em `dados/mapas/atlas-focos.json`, na árvore principal e nas seis de liga. A escolha (`ajustes.quer`) muda a ordem dos pontos e a opção de cada um, e vale mais que o farm e que a ordem da Forja. O arquivo se atualiza sozinho, como os outros do Atlas.
- **Escolhas revistas** com 21 páginas lidas em 31/12/2026: opção, motivo e ganho medido de cada foco, com as fontes no arquivo. Ganhos por hora de `farm.json` atualizados para os preços do dia.
- **Em que gastar os próximos pontos:** a tela conta quantos faltam para a escolha e colore só esse caminho. Na árvore principal, se o destino ainda está fechado, os pontos abertos vão para o caminho até ele (`RumoAtlas.quer`).
- Da escolha, vêm primeiro os pontos que já abrem, depois os que esperam algo no jogo. Ponto recomendado no meio do caminho entra na lista por conta própria.
- **O que vale parar** (`shared/farm.ts`): liga em que a pessoa quer algo deixa de ser "passa reto" e vira "se estiver no caminho".

## 0.33.0 (01/01/2027)

- **Mapa junto** (`shared/atlas-junto.ts`, `mapas/atlas-junto.ts`; docs/ATLAS.md): leituras encaixadas pelos mapas repetidos, no chão do Atlas, sem a perspectiva da câmera. Encaixe duvidoso fica como parte separada. Guardado por personagem e liga, sem imagem.
- **Rota além da tela:** planejada no mapa junto, com seta na beirada para o próximo mapa e opção de usar só a tela. Fila de prioridade na busca: mil mapas em cerca de 40 ms.
- **Navegação do Atlas:** "Última tela" e "Mapa junto". Destino e correções acompanham os mapas de uma leitura para a outra.

## 0.32.0 (31/12/2026)

- **Rota por objetivo** (`shared/estrategias.ts`, `shared/navegador.ts`, `dados/mapas/estrategias.json`; docs/ATLAS.md): 16 objetivos em quatro grupos, com regras declarativas, fonte em cada uma e conferência do arquivo inteiro. Busca em feixe no lugar dos sete modos. Perfil por personagem e liga. Motivos tirados de comparação com a rota mais curta e com a rota sem restrições. Até duas outras rotas para comparar.
- **Desenho novo** (`shared/tracado.ts`, `f-rota-atlas`): marcas por forma, seta, nome e número no lugar em que tapam menos, três modos no jogo.
- **Quadro clicável no jogo** (`overlay/atlas.ts`): só a área dele recebe o mouse. O clique nele não tira a rota da tela.
- **Leitura do Atlas** (`game/atlas-visao.ts`): moldura dourada reconhecida, e mapa colado a outro descartado.
- **Testes:** as cópias abertas pelas ferramentas não encostam mais no jogo (`ferramentas/dirige.mjs`).

## 0.31.1 (31/12/2026)

- **Navegação do Atlas** (`game/atlas-visao.ts`, `shared/atlas-rota.ts`, `overlay/atlas.ts`; docs/ATLAS.md): Alt+A tira uma foto, reconhece mapas, estados, mecânicas e linhas, e desenha a rota no jogo ou na imagem parada dentro da Forja. Sete modos, destino escolhido, correções e diagnóstico. A rota é uma sequência de mapas próximos, e cada um diz por que está nela. Sem farm escolhido, ela abre mais do Atlas.
- **Passo a passo** dos sete farms (`dados/mapas/passos.json`, `shared/jornada.ts`), com andamento por personagem, liga e estratégia, e a aba Guia no quadro por cima do jogo.
- **O que farmar agora** (`shared/conselho-farm.ts`): até três sugestões com motivo, preferências e dicas que se desligam por tipo.
- **Meu rendimento** (`shared/rendimento.ts`): sessões anotadas, lucro por hora com e sem prêmio raro, e o tamanho da amostra.
- **Waystone:** o painel diz também se ela serve para o farm escolhido.

## 0.30.0 (31/12/2026)

- **Runeshape Combinations** (`shared/runas.ts`, `game/runas-tela.ts`, `prices/premios.ts`): Ctrl+D ou F8 com o painel aberto lê os prêmios e mostra o valor de cada um. Só as linhas do painel são olhadas, pelo lugar delas na foto. Nome com letra trocada vem marcado para conferir, e gema sem cotação abre a busca de anúncios já com a base e o nível.
- **O que fazer agora:** as etapas abrem de novo, também depois de feitas, e cada passo tem uma caixa. As marcas ficam em `mapas/passos-marcados.json`; as paradas da missão usam a mesma marca da Rota.
- **Tecla de preço sem item embaixo do mouse:** o leitor devolvia a tela vazia, e os anúncios do mercado do jogo nunca eram lidos. O pedido `preco` lê a tela inteira na mesma foto quando não há item.
- **Uma Forja só, e a mais nova** (`services/programa.ts`): a trava já era comum às cópias desde a 0.29.0, mas quem abrisse primeiro ficava. Agora a cópia mais nova que já abriu fica anotada em `programa.json`; uma mais velha passa a vez para ela, e abrir uma mais nova com a velha aberta troca uma pela outra. A versão é lida do próprio programa, não da anotação.
- **Atalhos** da barra de tarefas, do menu Iniciar e da área de trabalho que abriam uma versão mais velha da Forja, ou uma pasta apagada, passam a abrir a atual.

## 0.29.0 (31/12/2026)

- **Dados fora da pasta do programa** (`database/lugares.ts`, `copias.ts`): `%APPDATA%` para o que não se recupera, `%LOCALAPPDATA%` para o resto. Mudança automática da `usuario` do portátil, conferida por SHA-256, que recomeça se for interrompida e nunca apaga a origem. Cópias de segurança rotativas, exportar e importar personagens. `dados-aqui.txt` mantém tudo ao lado do programa.
- **Uma cotação só** (`prices/moedas.ts`, `shared/economia.ts`): sai da troca oficial de moedas da GGG, hora a hora, com o poe.ninja de reserva. Antes, Currency usava uma fonte e o resto do programa outra, que atrasava porque o GitHub pula horários da tarefa. `Retry-After` respeitado.
- **`f-cotacao` e `f-preco`:** hora, liga e fonte da cotação em toda tela com preço; moeda original em destaque e conversão aproximada.
- **Mercado virou Upgrader**, e **Conselheiro da Forja, Conselheiro**. Os códigos internos e as escolhas salvas não mudaram.
- **Conselheiro:** `indica` escolhe até três trocas; o resto foi para "Ver a análise completa". A ordem pelo momento nos mapas só é calculada quando aparece.
- **Andamento:** `f-barra` só mostra porcentagem contada. Linha no alto da janela enquanto há trabalho.
- **Dicas:** todo `title` aparece no visual do programa, também por teclado e nos painéis.
- Preços do poe.ninja: quatro chances por hora na tarefa agendada (pedido 59), e quem chega cedo demais sai sem consultar o site.

## 0.28.1 (31/12/2026)

- **"Ver no mercado" recusado pelo site** ("The search is no longer valid"): a pesquisa de uma peça mandava até 30 atributos com mínimo e máximo, e passava do tamanho que o site aceita. Agora são no máximo seis linhas, só nos tipos em que elas podem estar, com o valor exato e o nível do item. O alto da janela diz o nome da peça.
- **Código certo do atributo da peça** (`procuraveis`): "# to Armour" e "#% increased Armour" têm dois códigos no site, o da peça e o geral, e a Forja ficava com um deles ao acaso. Agora vale o que cai na base. Afetava também a busca de preço.
- A busca de preço conta o máximo pedido no tamanho da pesquisa, pelo mesmo motivo.
- As somas que o site escreve no fim da peça ("+45% total to Cold Resistance") não entram mais como atributos dela.

## 0.28.0 (31/12/2026)

- **Únicos, em Currency:** "Atualizar agora" pede de novo as listas publicadas e a cotação de Divine Orb (`unicos.lista` com `novo`), com a hora dos preços ao lado. A lista de antes fica na tela até a nova chegar.

## 0.27.0 (30/12/2026)

- **Aba Mercado, o novo padrão de Melhorar equipamento:** o "Trade for these items" e o "Find best" do Path of Building 0.28.1, executados pelos arquivos originais num processo com o Path of Building puro (`forja-ajudante --mercado`, `mercado.lua`). Comparado com a cópia oficial em 40 builds: docs/POB_TRADE_PARITY.md.
- **Opções de pesquisa** e **Pesos dos atributos** com os controles, a ordem e os padrões do original, e listas com busca em português ou inglês. As escolhas ficam em cada build.
- Conselheiro da Forja, Melhorar uma peça, Corrigir minha build e Pesquisa avançada continuam, como modos à parte. Só calculam quando abertos.
- **Não diminuir as resistências** (`somasResist`, `derruba`): opção do Mercado, desligada de fábrica. Pede ao site o total que falta de cada resistência marcada e esconde os itens que a derrubam abaixo do mínimo. Desligada, nada muda.
- Cada item do Mercado mostra as resistências de hoje e com ele, avisa de atributo ou Espírito que passa a faltar e tem "Ver no mercado" em destaque.
- `ferramentas/paridade.mjs`: teste diferencial contra o Path of Building original.
- **Busca de preço:** os atributos que existem em mais de um tipo vão num grupo `count` só, com o mínimo igual à quantidade deles. Com um grupo por atributo, o site respondia "The search is no longer valid" ao marcar mais prefixos e sufixos. Falta confirmar no site.
- **Peças mágicas na lista do site:** o nome e a base vêm na mesma linha e a classe logo embaixo, e nenhuma era reconhecida ("Nenhuma peça encontrada").
- **Toda linha do item pode ser marcada.** A que o site não sabe procurar é conferida nos anúncios que vieram (`temLinhas`), e não muda a pesquisa.
- Leitura da tela: um número solto na ponta da linha ("20 ADDS 41 TO 71 PHYSICAL DAMAGE") não tira mais o atributo dos filtros. Ele entra como dúvida, para conferir.
- **Barra de progresso** em Pesquisar e Trazer mais, no painel do jogo e no programa, com os marcos que Melhorar equipamento já usava (evento `busca`).
- Quando o site não aceita a pesquisa, a Forja diz na hora, em vez de esperar 20 segundos com a lista antiga na tela. "Pesquisar de novo" aparece no aviso de que os filtros mudaram.
- **Painel do jogo:** a lista de anúncios cabe na largura (a lupa da 0.24.2 a tinha alargado), e Avaliar item e Comparar itens param em 70% da altura do jogo e rolam.

## 0.26.0 (30/12/2026)

- **Únicos, dentro de Currency** (`unicos.lista`): o preço médio de todos os únicos da liga, pelo poe.ninja, em grupos, com as Diamonds à parte. Ao abrir um, a pesquisa no site oficial sai com os modificadores escolhidos.
- **Os preços do poe.ninja vêm do ramo `precos`**, publicado uma vez por hora por `.github/workflows/precos.yml`. O programa não chama mais o poe.ninja para preço.
- `opcoes` em `dados/comercio.json`: os atributos que no site são uma opção com código próprio ("Allocates Abasement", "Passives in Radius of…"), tirados do Path of Building.

## 0.25.5 (30/12/2026)

- Corrigido: "Ambushing Hits inflict Corrupted Blood equal to #% of Damage" e a frase de duas linhas das bases de adaga usam no preço o filtro "Ambushing Hits are Corrupting" do site, com o valor da linha. O mesmo vale para outras 53 frases que o site escreve de outro jeito (`formas` em `dados/comercio.json`).

## 0.25.4 (30/12/2026)

- **O DPS em destaque é o do painel do jogo.** Com Ambush ou outra variável marcada, o destaque mostrava o DPS com ela, e não batia com o jogo. Agora o destaque é o número do painel, e o outro aparece ao lado como "Na luta". Vale na barra do alto, no Resumo, em Habilidades, em Melhorar equipamento e nos painéis por cima do jogo.
- Na aba No jogo, o dano por golpe, os usos por segundo e o crítico também são os do painel (`noPainel` na resposta do motor).
- As comparações de peça seguem com tudo o que foi marcado, agora com o nome "DPS na luta" quando ele é diferente do DPS no jogo.

## 0.25.3 (30/12/2026)

- **Filtro para a habilidade que a peça concede** ("Grants Skill: Level # …"): entra na busca de preço com o nível, e pode ser mantida em Melhorar equipamento. São 214 habilidades, em `habilidades` de `dados/comercio.json`.

## 0.25.2 (30/12/2026)

- Corrigido: a lista de filtros do preço mostra todos os modificadores do item. Os que já entram num total de cima aparecem como "já somada", em vez de ficar em "Ocultos". O que não tem filtro aparece como "sem filtro".
- Corrigido: frases sem número, como "Ambushing Hits with this weapon inflict Bleeding", viram filtro do site com o valor que querem dizer (`formas` em `dados/comercio.json`).
- O dano de caos da peça e "Forged by the Betrayal of Aldur" não contam mais como leitura com dúvida.

## 0.25.1 (30/12/2026)

- Corrigido: ao ler um item pela tecla, uma letra lida como número ("1NCREASED") tirava o modificador dos filtros e da conta. Agora a Forja reconhece a palavra.
- O aviso de leitura com dúvida do preço diz como trazer o item exato, com Ctrl+C, e mostra também a linha que não foi lida.

## 0.25.0 (29/12/2026)

- **Craft do zero:** escolha uma base em Craft, sem precisar de peça nem de build, e o prefixo ou sufixo.
- **Melhor caminho em cada situação:** peça nova, travar com Fracturing Orb, apostar com Chaos (com ou sem outro modificador travado), lado livre, último modificador e Reforge. Cada uma com a maior chance, a mais barata e a lista de todas as formas (`dados/craft/melhores.lua`, docs/CALCULATIONS.md).
- **Essences** entram nos caminhos, tiradas da tabela do Path of Building.
- Forgemarks e Bloodvials com preço de referência de 29/12 quando o poe.ninja não os lista.
- `craft.lua`: Chaos puro quando só um modificador pode sair, Whittling repetido e limpeza mais barata do erro de Desecration.

## 0.24.2 (29/12/2026)

- **Ver esta peça no mercado** (`mercado.peca`): na comparação de Melhorar equipamento e em cada anúncio da busca de preço. Abre a janela do mercado com uma pesquisa feita da base e dos valores da peça; a compra é da pessoa, no site. Antes só dava para voltar à lista inteira.
- "Voltar aos anúncios" virou "Todos os anúncios", na linha de baixo do cartão.

## 0.24.1 (29/12/2026)

- **Guia de farm, só dados:** zona corrompida da Weylin Acropolis em Expedition e Abyss, chefe do mapa primeiro no Rite of the Nameless, e o motivo do Vaal Temple com a medição do Fubgun.
- O teto de 3 Div por Tablet de Expedition vale fora da zona corrompida.
- **Delirium:** versão barata, com um modificador por Tablet, e preços do Simulacrum e dos Tablets de 29/12.
- Ganho por hora de Expedition, Ritual, Breach e Abyss refeito com os preços de 29/12.
- `farms.json` na revisão 5 e `farm.json` na 3. As versões desde a 0.17.0 baixam os dois sozinhas.

## 0.24.0 (29/12/2026)

- **Guia de farm completo.** Cada farm ganhou "Antes de começar" (Atlas, raridade, build e o que mais ele pede), "Em grupo" e "O que vender". Uma parte comum diz o que muda em grupo, seja qual for o farm.
- **Breach refeita:** Jado como Master, com Doryani em "Onde os guias discordam"; Tablets de 2 Rares e Wraeclast Besieged de 4 ou mais na busca; borda primeiro, centro depois; níveis de Wombgift e o que cada um dá.
- **Vaal Temple:** versão nova, o templo em serpente, com o tempo de montagem e o ganho medido pelo Fubgun. Corrigido: o passo que mandava matar o Architect em toda entrada atrapalhava quem ainda monta a estrada.
- **Delirium:** Waystone corrompida, Unexpected Missions e como levar a névoa até uma cidade.
- Abyss, Expedition, Ritual e Chefes: passos e requisitos que faltavam, conferidos com o Maxroll da 1.0.
- `farms.json` na revisão 3. As versões desde a 0.17.0 aceitam o arquivo e mostram o que conhecem dele.

## 0.23.0 (29/12/2026)

- **Árvore do Atlas com a arte do jogo:** ícones, molduras, começo e fundo de cada liga, baixados do poe2db quando a tela abre. Com as imagens desligadas, continua o desenho simples (docs/IMAGENS.md).
- **Revisão geral,** sem função nova nem retirada. Regras que ficam valendo em CLAUDE.md, "Qualidade".
- Textos: repetições cortadas, um nome só para cada coisa, português neutro.
- Telas: margens e cabeçalhos na mesma medida, lugar da barra de rolagem reservado, cor da gema num ponto, coluna vazia fora de Equipamento, estados de abrir e de erro iguais (`f-abrindo`).
- Segurança: leitura de código do Path of Building com limite e sem expressão lenta, área de transferência marcada como secreta ignorada, nome do usuário fora do registro, ferramentas de desenvolvedor fechadas no programa pronto, sem privilégio extra para `file://`.
- Corrigido: resposta de uma build gravada em outra, gravação que falhava em silêncio, eventos do registro do jogo contados duas vezes, resultado de busca antiga na tela nova, vírgula decimal nos filtros, diferença sobre zero.
- Funções repetidas de texto juntas em `shared/texto.ts`; pedido `melhora.rende`, que ninguém usava, fora.

## 0.22.2 (29/12/2026)

- **Logo novo** em vetor (`f-logo`) no topo da janela, nos painéis do jogo e em Sobre; a bigorna dele é o ícone do programa. A letra Cinzel saiu.
- **Abertura animada** de 3 segundos, uma vez por abertura; clique ou tecla pula, e Animações desligadas não a mostram.

- **Conselheiro da Forja:** até três trocas juntas, cada conjunto calculado inteiro, em planos Econômico, Recomendado e Máximo, com o papel de cada peça e a ordem de vestir (docs/FORJA_ADVISOR.md).
- **Corrigir minha build**, aba nova de Melhorar equipamento. O orçamento é parte do Conselheiro, em "Comparar outras compras". "Não trocar" protege uma peça.
- **Fortes, mas só acompanhadas:** a peça que sozinha quebra uma resistência aparece, com "Onde repor".
- **Atributos exigidos pela pessoa,** com valor mínimo, na Pesquisa avançada, mesmo os que a peça de hoje não tem. A Forja completa o resto, e a lista e os planos só usam peças que os têm.
- **Buscar melhorias vem direto,** sem janela, com um clique da Forja em "Sum". "Ver no mercado" mantém a busca tradicional.
- Análise Rápida, Inteligente ou Profunda, com botão de parar.
- Barra de andamento até 100% na análise, na busca no site e na conta dos anúncios, com os marcos medidos por etapa (shared/andamento.ts).
- Análise completa mede quanto cada atributo rende em vários valores, e ganhou a pesquisa "Para trocar junto com outra peça".
- Medições em docs/OPTIMIZATION_ENGINE.md; `ferramentas/mede-melhorar.mjs` as repete.

## 0.19.1 (29/12/2026)

- Corrigido: os painéis pequenos por cima do jogo, como o do preço, cortavam o que passava da altura da tela. Agora rolam, com a barra à direita.

## 0.19.0 (29/12/2026)

- **Variáveis do dano:** quadro no Resumo e no painel do jogo com chamas roxas, Ambush, Darkness, cargas, Rage e as situações que a build usa. Antes ficavam em "Cálculos extras".
- **O número que deve aparecer no painel do jogo,** quando não é o DPS da Forja.
- "Você andou 2 m durante a habilidade", do Momentum.
- Corrigido: "Igual ao jogo" comparava com o Ambush dentro da conta. O que já foi digitado é medido de novo uma vez.
- Corrigido: Shroud e outras habilidades que o jogo mostra por uso eram comparadas com o DPS.
- Corrigido: a velocidade do Crescendo não aparece no painel do jogo e saiu da comparação.
- Corrigido: "increased damage with Shades" não contava no golpe da Shade.

## 0.18.1 (29/12/2026)

- **O preço vem direto.** Pesquisar traz os anúncios sem abrir a janela do site. Ela só aparece quando o site pede a conta ou uma verificação. "Trazer mais" busca os seguintes do mesmo jeito.
- Corrigido: os anúncios vinham "todos sem preço". O site junta o código da moeda ao nome quando a página é copiada.
- Corrigido: a lista abria e a Forja continuava esperando, até a última imagem do site carregar.
- Corrigido: total de anúncios em pesquisas com mais de 10 mil, e a data "last week".
- Corrigido: a etiqueta de preço do vendedor e o rodapé do site entravam na peça como atributos.
- Pesquisar não mexe mais no que você tinha copiado.

## 0.18.0 (29/12/2026)

- **Melhorar uma peça, refeita.** A peça em uso virou só a referência: a pesquisa parte do que a build precisa e do que rende nela, com atributos, bases e combinações que a sua não tem.
- **Três modos:** Recomendação da Forja (o que trocar primeiro), Melhorar equipamento e Pesquisa avançada.
- **Diagnóstico da build:** o que não funciona, o que está fraco e o que sobra, sempre com o número que prova.
- **Pesquisas por objetivo:** recomendada, mais barata, mais dano, mais defesa, dano e defesa juntos, outra base, combinações e ponto fraco.
- **Por que a Forja recomenda este item** e **Detalhes da análise.**
- **Restrições separadas:** atributos, habilidades, vida, escudo de energia, perda máxima de EHP, mesma base e únicos.
- Objetivo de fábrica novo, "Recomendado pela Forja". Build que estava em "Equilíbrio" sem mínimos passa para ele.
- **O preço dentro da Forja:** tabela de anúncios, valor estimado com confiança, conversão de moedas, filtros da lista, prévia da peça, comparação com a build e "trazer mais" sem repetir.
- **Tolerância dos filtros** (exata, −5 a −20% ou outra), Limpar, Restaurar e Ocultos.
- **Acompanhar uma pesquisa:** marca o que é novo desde a última vez. Só quando a pessoa pesquisa de novo.
- **O que a Forja sabe do jogo agora**, com a origem de cada dado, em "O que fazer agora".
- O registro do jogo é procurado em todos os discos e nas bibliotecas da Steam.
- Corrigido: o atalho do hideout apagava o que a pessoa tinha copiado, em vez de devolver.
- **Perigo da Waystone** na sua build, com Ctrl+C ou Ctrl+Shift+C.
- **Preço com um clique:** no preço de um item, Pesquisar abre a lista e já a traz. Dá para desligar em Ajustes.
- **Pontos de conjunto de armas:** quantos cabem, com os da ascendência, e o terceiro conjunto na árvore.
- Corrigido: desde a 0.15.0, uma gema lida errada fazia a Forja tirar níveis de todas as outras. As rebaixadas voltam sozinhas.
- Corrigido: habilidade secundária sem suporte deixava o personagem "incompleto".
- **O craft já saiu?** com Alt+C.
- Corrigido: a pesquisa somava o ganho do atributo novo por cima da peça em uso, sem tirá-la. Com alguns únicos em uso, quase nenhum atributo aparecia.

## 0.17.0 (29/12/2026)

- **Escolher o farm.** Tela nova em Mapas: Expedition, Ritual, Breach, Abyss, Delirium, Vaal Temple e Chefes, cada um com Tablets em até três preços, Waystone, Atlas, Masters, passo a passo, o que rende segundo quem mediu, onde os guias discordam e as fontes.
- **O farm escolhido manda no resto.** A ordem e as opções na tela Atlas, o "O que fazer agora", o que vale parar no mapa e o quadro por cima do jogo passam a seguir a escolha. Sem escolha, tudo segue como antes, pelos pontos do Atlas.
- **Tablet direto na loja.** Cada Tablet do guia abre a busca pronta na loja oficial, com os modificadores e o preço máximo.
- O guia de farm se atualiza sozinho, como as outras regras de mapa.
- **Corrigido: teto de preço escondia os mais baratos.** "Até 2 Divine Orbs" só achava quem anunciava em Divine Orb. Agora o teto vale para qualquer moeda, pela cotação da liga.
- Ganho por hora de cada liga atualizado com as medições de 29/12/2026.
- **Corrigido: erro ao abrir o quadro por cima do jogo** antes de a build carregar.

## 0.16.1 (29/12/2026)

- **Corrigido: o DPS no jogo contava efeitos de luta.** Build importada costuma vir com Rage, cargas, banner e condições como "acertou crítico recentemente" ligados, e o número ficava várias vezes maior que o do painel do jogo. Agora ele conta o que está sempre ativo e o que você escolher, e Resumo mostra à parte o valor com o resto.
- **Corrigido: nível da habilidade somado de novo.** Quem lia as habilidades antes de registrar a peça que dá nível ficava com o bônus duas vezes. Agora vale o nível que o jogo mostra, e a Forja separa o bônus quando a peça entra.
- **Corrigido: DPS bem menor que o do jogo depois do F8.** Sem o bônus de nível das peças na build, a habilidade caía para o nível 21, e o dano saía de 2 a 5 vezes menor. Agora a conta usa o nível lido.
- **A conta não bate com o jogo.** Quando o DPS lido fica longe da conta, o aviso continua na tela, com os dois números e o que conferir, até a build fechar.
- **Corrigido: velocidade de flecha no dano.** Com a passiva que soma a velocidade de projétil ao dano com arcos, "increased Arrow Speed" ficava de fora, e a melhor aljava podia aparecer como pior. Conferido no jogo com duas aljavas.
- **No jogo e Cálculos extras.** O dano da habilidade tem duas abas. A primeira é o painel do jogo: nível, qualidade, DPS, dano por tipo, velocidade e crítico. A segunda soma à parte o que o jogo não soma, conforme a habilidade: cada inimigo, projéteis, lacaios, totens, as duas armas, dano contínuo e Rage.
- **A Mark é outra habilidade.** O bônus dela não entra no dano das demais em nenhuma conta, e a opção de ligar saiu.
- **Leitura que dá para corrigir.** Nível, qualidade e DPS de cada habilidade lida podem ser digitados antes de ir para a build.
- **Igual ao jogo.** Quadro em Resumo e no painel do jogo para digitar o nível, a qualidade e o DPS de cada habilidade, com a situação de cada uma. Substitui o campo que só valia para a principal.
- **Joias da árvore pelo Ctrl+C.** A comparação mostra cada encaixe, com a passiva mais próxima, e a joia entra na build pelo painel. Encaixe sem joia registrada aparece no aviso de personagem incompleto.
- **Corrigido: peça contada duas vezes depois da leitura.** Registrar uma peça num espaço que a Forja não conhecia mede de novo o ajuste para o DPS lido.
- **Corrigido: a leitura desfazia a parte escolhida da habilidade** e as gemas ligadas dentro de outra. Em gema que ativa outra, o nível lido é o da gema de fora.
- **Corrigido: suporte faltando aparecia como Rage.** Um DPS no meio da faixa fechava com alguma quantidade de Rage, e a Forja punha essa Rage na conta. Agora só zero e cheia são reconhecidas sozinhas.

## 0.16.0 (28/12/2026)

- **A porcentagem de dano na comparação sai do DPS do painel do jogo**, o mesmo número mostrado. Com um inimigo escolhido, ou em build de dano ao longo do tempo, segue a conta contra o inimigo.
- **O dano parte do número do jogo.** O DPS lido do painel de habilidades, ou digitado em Resumo, vira o ponto de partida do dano e das comparações de peça.
- **Ctrl+C já responde.** Copiar um item no jogo abre a comparação sozinha: troque, fique com a sua, ou o que falta para poder trocar. Não precisa de outra tecla. Dá para desligar em Ajustes.
- **Os dois anéis lado a lado.** Cada diferença contra o Anel 1 e contra o Anel 2 na mesma tabela, e a resposta diz qual deles sai.
- **Copiados.** Os últimos 30 itens copiados, com a resposta de cada um, no painel do jogo e em Comparar peça.
- A resposta avisa quando o ganho de um lado custa o outro, e quando a troca tira raridade ou velocidade de movimento.

## 0.15.0 (28/12/2026)

- **O que trocar primeiro.** Melhorar uma peça abre com a ordem de troca da build. A Forja testa o mesmo esforço em cada espaço, uma rara com quatro bons atributos, e põe na frente a que mais melhora.
- **Pelo seu momento.** O que pesa sai do registro do jogo e da conta: quem morre vê defesa, quem demora vê dano, quem faz as duas coisas vê raridade. Resistência abaixo do mínimo e caos fraco também contam. A tela diz os motivos, e dá para usar só o objetivo da build.
- **Runas antes das peças.** Encaixe vazio e runa fraca aparecem primeiro, com a melhor runa para o lugar e o preço.
- O que trocar primeiro entra em O que fazer agora e no quadro do jogo.
- A rara sugerida repõe o Espírito, os atributos e a velocidade de movimento que só a peça em uso segura. Antes ela podia desligar uma gema ou sugerir uma bota lenta.
- Trocar dano por defesa, ou o contrário, só é sugerido quando o ganho é pelo menos metade do que se perde.
- **Suportes na foto.** O desenho é comparado pelo contorno e pela cor, e os já conferidos no jogo são reconhecidos direto. Qualquer suporte lido pode ser trocado, a busca aceita "2" no lugar de "II", e nenhum fica fora da lista por não combinar no Path of Building.
- **Dano da habilidade em si.** O bônus de uma Mark não entra mais no dano nem na comparação de peças, a não ser que a pessoa ligue em Resumo. Vale também para a build de referência.
- Depois de ler as habilidades, a Forja diz se o DPS da conta bate com o do jogo.
- Corrigido: habilidades lidas antes da 0.13.1 ficavam com o nível das peças somado duas vezes até a pessoa ler de novo. Agora a conta se acerta sozinha quando a gema não caberia no nível do personagem.
- Corrigido: o painel podia sair da frente quando outro programa tomava o lugar do jogo no instante em que a pessoa terminava de escolher.

## 0.14.0 (28/12/2026)

- **O que fazer agora decide, em vez de lembrar o óbvio.** Dentro do mapa, o quadro diz em que mecânica parar, quais passar reto, quantos mapas por hora a parada custa e quando isso muda. Sai das passivas do Atlas que a pessoa tem, dos pontos de cada liga e do ritmo dela.
- **Vale parar?** Na tela O que fazer agora, cada mecânica do mapa com a resposta, o motivo e o que falta para ela passar a valer.
- **O que segura o seu farm.** Pelo tempo e pelas mortes nos últimos mapas altos e pela conta da build, a Forja diz se falta defesa, dano ou raridade, qual é o ponto fraco e onde sobra resistência.
- **As regras se atualizam sozinhas.** Regras de farm, Rota e ordem do Atlas são conferidas ao abrir e a cada seis horas. Quando o projeto publica uma revisão, ela vale sem versão nova do programa.
- Encher o Atlas compara repetir o Arbiter of Divinity com fazer mapas, pelos tempos da própria pessoa.

## 0.13.1 (28/12/2026)

- Corrigido: ler as habilidades duas vezes seguidas, ou colar uma gema copiada, somava de novo o nível que as peças dão. O dano e os requisitos apareciam maiores. A Forja avisa quem precisa ler as habilidades de novo.
- Corrigido: sem os pontos de atributo conferidos, o aviso de peça ou gema desligada mostrava números que eram um palpite. Agora só pede para conferir.
- Corrigido: o preço de gema era procurado pelo nível já somado com o das peças.

## 0.13.0 (28/12/2026)

- **O que fazer agora, por cima do jogo.** Um quadro pequeno no canto abre sozinho com o jogo: o passo do momento, o que vem depois, o tempo do mapa e como foi o último. O clique passa por ele. Dá para arrastar, deixar em uma linha, tirar no X e chamar com Alt+N.
- **Avisos importantes.** Na segunda aba do quadro: resistência abaixo do mínimo ou negativa, peça ou gema desligada, morte no mapa, tentativa que uma morte perde, mortes repetidas, mapa que dá pouca experiência, dado que falta e atalho que não vale. Cada um diz como resolver e pode ser dispensado.

## 0.12.0 (28/12/2026)

- **Atlas: o ponto de agora em cada árvore.** Na árvore principal e em Abyss, Breach, Delirium, Expedition, Temple e Ritual, a tela diz qual ponto pegar agora, o que ele faz e até onde leva. No desenho ele aparece com um anel e a palavra "Agora".
- **Atlas: o que você já tem.** Cada árvore mostra quantos pontos estão pegos e o nome deles.
- **Atlas: Já tenho.** Ponto que o registro do jogo não mostra pode ser marcado à mão, e a ordem segue dali. Dá para desfazer.

## 0.11.1 (28/12/2026)

- A Forja procura versão nova a cada 10 minutos, e não mais a cada 2 horas.
- Corrigido: quando o GitHub recusa a procura por excesso de consultas na mesma internet, a Forja mostrava só "erro 403". Agora diz a que horas volta, procura de novo sozinha e deixa o link da página. O motivo também vai para o registro.

## 0.11.0 (28/12/2026)

- **Vaal Temple lido por foto.** Abra o console e aperte Alt+V. A Forja reconhece as cartas e as salas e põe, por cima do console, o número de cada carta na casa em que ela vai.
- **Colar print.** Em Mapas, Vaal Temple: tire um print do console com Windows + Shift + S e cole com Ctrl+V. O tabuleiro e as cartas entram sozinhos.
- **Tabuleiro com os ícones do jogo.** As salas aparecem com a imagem delas, e os Paths, com o formato de cada um. Marcar à mão continua disponível, mas não é mais preciso.
- **Formato dos Paths.** A sugestão não olhava para que lados cada carta Path abre e podia indicar uma casa que o console recusa. Agora respeita o formato.

## 0.10.0 (28/12/2026)

- Suporte em dúvida na leitura das habilidades agora se escolhe digitando o nome, em português ou inglês, dentro do próprio painel. A lista antiga abria em outra janela e podia fechar o painel. Ler de novo com a lista rolada mantém o que você já escolheu.
- **A Forja aprende os desenhos.** Diga uma vez qual é o suporte: ela marca os iguais nas outras habilidades e reconhece sozinha nas próximas leituras. Errou? Escolha de novo, e vale a última resposta. O desenho guardado fica só no seu computador.
- **O que a troca faz com a build, sempre à vista.** Em toda comparação de item, um quadro mostra as quatro resistências com a peça nova, quanto falta para o mínimo ou quanto sobra, e o que muda em dano, vida, defesas, Espírito e movimento. Resistência que cai abaixo do mínimo aparece em destaque. O aviso também sai na consulta de preço, sem trocar de aba.
- **O que desliga, por quê e como resolver.** Quando a troca tira atributo, a comparação diz quais peças, habilidades e suportes param de funcionar, quanto falta repor e o efeito em cadeia: a peça que desliga leva os bônus dela, e isso pode desligar outra. Se faltar Espírito, diz qual habilidade desligar.
- O Resumo avisa o que já está desligado na build de agora.
- O painel continua na frente do jogo enquanto você usa um campo dele.
- **O que há de novo? agora ensina a usar.** Cada novidade traz um guia passo a passo. Para quem contribui: sem o guia nos itens de Novo, os testes falham.
- Quem vê os nomes em inglês também pode procurar gema em português ao montar a build.

## 0.9.2 (28/12/2026)

- Corrigido: em "O que há de novo?", clicar em "Ainda não conferido" não abria a lista.

## 0.9.1 (28/12/2026)

- **O que há de novo?** Uma tela com as novidades, separadas em Novo, Melhorado e Corrigido, abre uma vez depois de cada atualização. Quem pulou versões vê todas as que perdeu. Fica também em Ajustes, no quadro Versão, com as versões antigas.
- As novidades da versão que saiu aparecem organizadas em Ajustes, antes de atualizar.
- O pé do menu não mostra mais a versão do Path of Building, que continua em Sobre.
- Para quem contribui: notas da versão passam a ser obrigatórias. Sem elas os testes falham, o pacote não é montado e o lançamento não sai.
- **Vaal Temple**, em Mapas e no painel do jogo (Alt+V): marque as cartas que o console mostrou, e a Forja numera no tabuleiro a melhor casa para cada uma, na ordem certa, com o motivo. O tabuleiro tem a mesma posição do jogo.
- Escolha o que quer do templo: mais itens, Smithy no nível III, experiência, Flesh Surgeon no nível III ou o caminho até a Atziri.
- O templo fica guardado. Na volta, marque o que caiu: sala que ligava outras vira Path, como no jogo. Se o console não deixar pôr numa casa, o X procura outra.
- A tela também diz em que sala usar os Medallions que protegem e que sobem um nível, e quanto o templo rende antes e depois das cartas.
- A Forja não lê nem clica no console: as cartas são marcadas pela pessoa.
- **Atlas: a prioridade das seis árvores de liga.** Abra Abyss, Breach, Delirium, Expedition, Temple ou Ritual no alto da tela: cada uma mostra a ordem inteira dos pontos, numerada também no desenho, com o motivo, a opção sugerida quando há escolha e o que é preciso vencer para abrir. Ao lado, onde ganhar os pontos dela.
- Na árvore principal, um quadro resume as seis: quantos pontos você já tem e qual é o próximo. O que fazer agora também diz o próximo ponto da liga que você está fazendo.
- Corrigido: o Engulf in Darkness aparecia em DPS, como se explodisse a cada ataque. Agora mostra o dano de uma explosão, que é o número que a tela do jogo mostra.
- Com duas armas, o Engulf in Darkness que vem de um suffix conta só com a arma que tem esse suffix, em qualquer mão, e a tela diz qual é. A tela do jogo mostra a média das duas. O Ambush completo segue a mesma conta.

## 0.9.0 (28/12/2026)

- **O que fazer agora** segue a ordem do endgame que o Fubgun publicou para a 1.0: missão da Fortress, Conquerors of the Atlas uma vez, Atlas cheio, uma liga e, por último, os Masters. No alto, uma barra mostra em que etapa você está.
- Cada passo diz como fazer. Falta Waystone? Ela explica como subir o tier. Vai aos Halls? Mostra quantas vezes você morreu nos últimos T15. Faltam pontos no Atlas? Diz de onde tirar e estima quantos mapas e horas faltam, pelo seu ritmo.
- Dentro de um mapa, ela diz se vale ir direto ao chefe ou fazer a liga primeiro.
- O Atlas só recomenda ponto que já abre para você. O que espera uma parada da Rota aparece depois, com o nome dela.
- Com o jogo em português, os nomes de mapas, paradas e pontos do Atlas aparecem também em português.
- **Suas habilidades por uma foto.** Abra o painel de habilidades no jogo e aperte a tecla de ler a tela: a Forja reconhece cada habilidade, o nível e agora também os suportes, pelo desenho. O que ela não tem certeza, ela mostra e pergunta. Graus I, II e III têm o mesmo desenho, então esses você confere.
- **Pontos de atributo descobertos pela ficha.** Com as suas peças já na build, leia a ficha do personagem com a mesma tecla e clique em Descobrir meus pontos de atributo. A divisão só fica se a conta refeita der os mesmos números do jogo.
- O Resumo mostra quanto sobra de cada resistência: 75% (105%) quer dizer que dá para perder 30 numa troca de peça.
- A Rota ganhou Conquerors of the Atlas e Masters of the Atlas. O registro do jogo não mostra os dois: você marca quando fizer.
- **Ambush mais completo:** entram na conta a chance de crítico em Ambush, dano Lucky, Bleeding, Poison, Lunaris Boost e o que faz cada ponto de Darkness valer mais (passivas, Grim Bargain e Dark Torture).
- **Corrupted Blood do Ambush** agora conta de qualquer peça e da passiva Weapon Mastery: Malice, não só das armas. Antes ele também sumia quando a peça vinha com a faixa do atributo no lugar do valor.
- **Joias de raio** com atributos de Ambush agora contam.
- A opção de Ambush no Resumo aparece também para quem só tem passivas ou peças de Ambush.
- **Mais linhas da 1.0 na conta:** cerca de 55 tipos de linha de peças e passivas e 17 efeitos de gemas que o Path of Building ainda não lê, como Fissures, Fragment Skills, Combo Finisher, Meginord's Pride, Infusion Inhibition e Long Fuse.
- **Situação da luta**, no Resumo do modo avançado: marque o que vale na sua, como inimigo Pinned, Boost, Glory gasta ou Infusion guardada. Só aparece o que a sua build usa.
- **Corrigido: mapa T16 que você nunca fez.** Tempo por mapa mostrava o tier a partir do nível da área, mas Irradiated e corrupção somam nível: um T15 irradiado aparecia como T16. O registro do jogo não diz o tier, então a tela agora mostra o nível. "O que fazer agora" segue a mesma regra.
- **Corrigido:** se o jogo fechava dentro de um mapa sem avisar, o tempo dele continuava correndo, até por dias, e "O que fazer agora" mandava terminá-lo.
- **Corrigido:** o acampamento da Hilda e os dos mercadores contavam como mapa, e viravam o seu mapa mais rápido.
- **Corrigido:** para ler os suportes, a Forja fotografava todas as janelas abertas. Agora usa só a foto da janela do jogo, a mesma que lê o texto.

## 0.8.1 (28/12/2026)

- Corrigido: a habilidade que uma peça ou passiva concede e que você também copiou do jogo aparecia duas vezes em Habilidades. Agora é uma só, com os seus suportes, e "Usar na build" muda os dela.

## 0.8.0 (28/12/2026)

- **O que fazer agora**, primeira tela do menu e também no painel de mapa do jogo: a Forja junta numa ordem só a próxima parada da Rota, o ponto do Atlas, a resistência abaixo do mínimo, o tier em que você está morrendo e o que mais falta para o seu guia. O que ela não consegue ver, não supõe.
- **Registro do jogo em português:** mortes, AFK, nível e a fala que encerra um Gateway passam a ser lidos com o jogo em português. Antes, Tempo por mapa mostrava 0 mortes e o tempo em AFK contava como mapa.
- Corrigido, na Rota: entrar no Burning Monolith ou na Origin Tower antes da hora marcava a parada, e as anteriores, como feitas.
- **Herald of Chayula e Archon of Chayula entram na conta, como estimativa.** O Path of Building não calcula o dano do Decay nem o bônus do Archon. Agora a Forja calcula a explosão do Herald pelos acertos que você deu antes dela (dez, até você mudar), o DPS de um tornado do Archon e, com "Archon of Chayula ativo" ligado, o bônus dele nas outras habilidades. A tela diz sempre que é uma estimativa, e ela não muda qual habilidade é a principal.

## 0.7.3 (28/12/2026)

- **Testar suportes**, em Habilidades: troque os suportes de qualquer habilidade e veja o que você ganha, o que perde e o que fica igual de dano, defesas e resistências. A lista mostra quanto cada suporte que combina rende naquele encaixe, no seu objetivo, e avisa quando dois são da mesma família ou quando o de linhagem já está em outra habilidade. Se a habilidade não causa dano, os números são os da principal. A build só muda em "Usar na build".
- Corrigido: as habilidades que vêm da arma, de outra peça ou de uma passiva entravam na conta e não apareciam em Habilidades no personagem montado na Forja. Agora aparecem e aceitam suportes.

## 0.7.2 (27/12/2026)

- **Runas sem as linhas Bonded de quem não pode usá-las.** Elas só valem com a passiva que as libera (Wisdom of the Maji, da Shaman) ou, num Idol, com outro Idol que as libera na mesma peça. Já não entravam na conta; agora também não aparecem na lista nem na peça simulada.

## 0.7.1 (27/12/2026)

- **A runa que já está na peça é reconhecida**, também nas peças copiadas do jogo e nas que já estavam guardadas sem o nome dela. Quando nenhuma combinação dá exatamente os números da peça, a tela diz isso em vez de adivinhar.

## 0.7.0 (27/12/2026)

- **Runas:** tela nova para trocar as runas da arma, ou de qualquer peça com encaixe, e ver, lado a lado, a peça e o que você ganha, perde e mantém de dano, defesas e resistências. A lista mostra quanto cada runa, Soul Core ou Idol rende naquele encaixe, no seu objetivo, e avisa quando o personagem já tem o máximo de um tipo ou quando a runa atual não sai mais. Dá para testar encaixes a mais. A build só muda em "Usar na build".
- **Melhorar uma peça, as melhores primeiro:** o site abre a lista pelo menor preço. A janela do mercado e a tela ensinam a clicar em "Sum", embaixo de um anúncio, para ver primeiro as de mais pontos, e a Forja avisa quando a página trazida não estava nessa ordem.
- **Manter linhas da sua peça:** um clique em cada linha, ou em "Manter tudo", e a busca só traz peças que também as tenham.
- **Ambush completo em "O que melhorar nesta build":** a peça sugerida, a busca e a ordem dos resultados passam a seguir o golpe em Ambush com o que ele deixa. Aparece nas builds que usam Ambush.
- **Preço dos anúncios:** entende também o preço escrito junto do rótulo, com o código da moeda ou em outro idioma.
- **Genesis Tree**, em Mapas: a árvore da Breach desenhada como no jogo. Escolha o que buscar, e a tela diz qual ponto pegar e aonde ir para ganhar o próximo.
- Corrigido: o botão "Atualizar agora", em Currency, e a linha destacada voltaram às cores do programa.

## 0.6.0 (27/12/2026)

- **Currency:** o preço de tudo o que se troca em pilha, por grupo, em Exalted, Chaos e Divine, com a mudança em 7 dias, o que cada item faz e favoritas. "Atualizar agora" baixa as trocas das últimas horas, publicadas pela GGG (docs/API_GGG.md).
- **Árvore passiva com a cara da do jogo:** ícones, molduras, linhas, desenhos dos grupos e a sua ascendência dentro do anel do centro. As imagens são baixadas do repositório do Path of Building na primeira vez que a árvore abre (73 MB). "Comparar com o guia" mostra o que falta pegar.
- Corrigido: Tempo por mapa, Atlas e Rota só mudavam ao abrir a tela. Agora acompanham o jogo com a tela aberta.

## 0.5.0 (26/12/2026)

- **Visual novo, Grafite & Ouro**, em todas as telas e painéis: grafite, detalhes em ouro, ícones de traço e a bigorna no topo.
- **Vidro fosco nos painéis do jogo.** Quem desfoca o que está atrás é o próprio Windows (11, 22H2 ou mais novo). Nos outros, a transparência é simples.
- **Aparência, em Ajustes:** três níveis (Econômico, Equilibrado e Premium), transparência da janela e do painel, gradientes, sombras, animações, tamanho e voltar ao padrão. Muda na hora.
- **Comparar no jogo ficou direto:** seu item, o novo e o ganho em destaque. Tudo o mais está em Ver detalhes.
- **Melhorar uma peça:** a peça no alto, a busca em uma linha e os resultados em tabela, com a comparação ao lado. Os filtros ficam recolhidos, com o resumo à vista.
- **Atualizar pelo canto do menu:** seta quando há versão nova e bolinha verde quando está em dia. A Forja verifica ao abrir e a cada 2 horas, e só atualiza quando você clica.
- A transparência agora é só do fundo do painel; o texto fica sempre inteiro. A opacidade que você tinha escolhido foi convertida.

## 0.4.0 (26/12/2026)

- **Tempo por mapa, Atlas e Rota do Atlas:** pelo registro do jogo, só com a leitura dele ligada. Hideout, AFK e jogo fechado não contam. No jogo, Alt+M.
- **Craft:** do atributo desejado aos caminhos até ele, com chance estimada e custo. Ainda sem essências, Alloys e emoções líquidas.
- **Ambush, Darkness e Corrupted Blood** entram na conta, e o Resumo mostra o que ficou de fora dela. São contas da Forja por cima do Path of Building (docs/CALCULATIONS.md).
- **Suportes de habilidade dada por passiva ou peça** agora valem, e maldição que não alcança o inimigo sai da conta.
- **Path of Building 0.28.1.** O DPS de muitas builds muda. Habilidade que bate com as duas armas, como o Eviscerate, agora conta os dois golpes. O número "no jogo" segue o da tela do jogo, que mostra a média deles.
- A leitura dos mapas só acompanha o registro com o jogo na frente, como o resto da Forja. Abrir uma das telas atualiza na hora.
- Corrigido: passiva que o registro mostrava como tirada, mas que ainda segura outras, volta para a árvore.

## 0.3.0 (25/12/2026)

- **Dois caminhos no começo:** usar os seus itens, um a um (registro do jogo, Ctrl+C e Ctrl+V), ou importar uma build pronta de uma vez.
- **Importar uma build pronta** mostra o caminho de cada lugar: poe.ninja, Path of Building, Maxroll, Mobalytics e outros. Um caminho leva ao outro a qualquer hora.
- **Guias do Maxroll e do Mobalytics viram a sua build.** Se o guia tem fases, você escolhe qual. As peças são as do autor, e a tela diz isso.
- **O Maxroll agora tem conta de dano**, também em Referência: peças com runas e valores, gemas com nível e qualidade, passivas, joias e atributos vão para o Path of Building. O que não foi reconhecido aparece numa lista no Resumo.
- Corrigido: olhar um espaço sem peça parava o motor de cálculo, que religava sozinho.
- Corrigido: um erro do Path of Building numa build fazia as seguintes falharem.

## 0.2.0 (25/12/2026)

- **O seu personagem sem o Path of Building:** "Conectar meu personagem" lê o registro que o jogo grava (Client.txt) e mostra os personagens achados. Classe, ascendência, nível e passivas vêm dele. Peças e habilidades entram por Ctrl+C no jogo e Ctrl+V na Forja; suportes, bônus de missão e pontos de atributo se escolhem na tela.
- **Primeiro uso novo:** boas-vindas e um assistente em seis partes, que pode ficar pela metade. O Path of Building só é oferecido ali quando o registro não é achado.
- **O que falta:** cada parte aparece como completa, parcial, pendente ou para conferir.
- **Árvore editável** e desfazer para o personagem montado na Forja.
- **Passivas que você clicou e não confirmou** aparecem à parte e podem ser descartadas.
- **Aviso quando a build muda no Path of Building**, com Atualizar agora e Ignorar, também para o que mudou com a Forja fechada.
- **Passo a passo do Path of Building**, com o motivo de cada parte e os erros comuns. A lista de builds mostra ascendência e nível, e a pasta pode ser escolhida.
- **F5 vai para o hideout.** A tecla muda em Painéis no jogo.
- **Mercado oficial em Ajustes** mostra "Logado", e a entrada não se perde ao fechar o programa.

## 0.1.0 (25/12/2026)

A numeração recomeça aqui. As versões abaixo, de 1.0 a 1.5.0-beta.1, foram de teste e nunca foram publicadas.

- **Anúncios com um clique:** o botão "Trazer para a Forja", na janela do mercado, copia a página inteira e calcula tudo. Não precisa mais de Ctrl+A e Ctrl+C.
- **Não diminuir as resistências abaixo de:** fogo, frio, raio e caos com marca e mínimo próprios em cada build. Vale para as recomendações e já sai como exigência na pesquisa do site. O caos começa no valor que a build tem.
- **Versão no pé do menu**, e a atualização em Ajustes. Começa a procurar versão nova quando o projeto for publicado.
- **Painel do Alt+B com o jogo aberto:** listas, campos de número e buscas agora recebem o mouse e o teclado. Antes só funcionavam na janela da Forja.

## 1.5.0-beta.1 (25/12/2026)

- **Melhorar uma peça refeita:** lista de resultados à esquerda, ficha da peça no centro e o que muda na build à direita. Ordena e filtra sem consultar nada de novo.
- **Vários anúncios de uma vez:** na lista do site, Ctrl+A e Ctrl+C. A Forja separa os anúncios, tira os repetidos, calcula cada um na sua build, mostra o andamento e dá para parar. Os prontos já aparecem.
- **As preferências ficam em cada build:** preço máximo, ganho mínimo, atributos exigidos e o resto. "Filtros recomendados" volta ao sugerido.
- **A build mudou, a lista se refaz sozinha.**
- **Preço de rara pelos anúncios copiados:** no Ctrl+D e em Preços aparecem o mais barato, o valor do meio e a lista.
- **Menos passos:** a liga, a última build e os últimos filtros voltam sozinhos; falha passageira de internet é tentada de novo.
- **Menos memória em uso pesado:** cerca de 100 MB a menos depois de centenas de contas.
- **Licença MIT** para o código próprio.
- Inclui tudo da 1.4.1, que não chegou a ser lançada.

Corrigido, entre outros:

- **O conjunto de armas errado:** quando a habilidade usa o segundo conjunto, "Pôr na build" oferecia o primeiro. Agora vale o conjunto que a habilidade usa.
- Peça do conjunto guardado podia ganhar o selo "Comprar esta" por um efeito que só vale com ele em uso. Agora avisa, não recomenda e fica fora de "Todas as peças".
- Peça que subia o dano contra o inimigo mas derrubava 5% ou mais do DPS da tela do jogo aparecia como melhora. Agora aparece como troca.
- Trocar uma peça que concede habilidade mantinha na simulação o bônus da habilidade que saía. Numa build de teste a conta errava 15%.
- Terceiro conjunto de armas e terceiro anel ficavam fora de algumas contas.
- Um arquivo de ajustes corrompido ou pela metade podia impedir o programa de abrir. Agora vale a cópia de segurança.
- O último acerto da árvore por cima do jogo se perdia ao fechar rápido.
- Clique duplo repetia o pedido, e uma resposta atrasada podia aparecer no lugar da nova.
- Colunas da lista de melhorias vazavam em janelas médias.

## 1.4.1 (não lançada)

- **A Forja identifica a Rage:** abra a tela de habilidades no jogo e aperte F8. Ela procura com quanta Rage a conta desta build chega no DPS que o jogo mostra, usa esse valor e diz qual foi. Se nenhuma quantidade explica o número, nada muda e ela avisa.
- **DPS sem Rage e com ela cheia** aparecem juntos no Resumo, e a Rage em uso aparece ao lado do DPS no alto da janela.
- **Nenhuma peça que derrube fogo, frio ou raio abaixo de 75% é recomendada.** Vale para único, rara sugerida e peça colada. A rara sugerida já vem com a resistência que falta, e a busca no site exige isso. O mínimo se muda em Ajustes.
- **O atalho não chega mais ao jogo:** o D de Ctrl+D não faz o personagem andar. Dá para desligar em Painéis no jogo.
- **Filtros na árvore do Alt+T:** build seguida, já tem, só na sua, futuros, fases anteriores e destaque de chaves e joias. Cada um liga e desliga, e a escolha fica gravada.
- **Peça sem o botão de copiar do site:** vale o texto do anúncio selecionado com o mouse. A instrução antiga falava de um botão que o site não mostra.

Corrigido:

- O potencial de crafting de uma peça mágica dizia só o que cabe hoje. Agora diz também quanto cabe virando rara.
- O atributo fixo da base, lido na foto, era tratado como atributo desconhecido e podia ocupar um lugar que não ocupa.

## 1.4.0 (25/12/2026)

O que o teste no jogo real mostrou.

- **O que comprar:** a Forja calcula na sua build os únicos à venda que cabem em cada espaço e mostra só os que melhoram, com preço médio, DPS que o jogo vai mostrar e % de ganho. "Todas as peças" diz onde o dinheiro rende mais.
- **Raras:** antes de abrir o site, uma peça é montada e calculada inteira. A tela diz com quais atributos ela já melhora, quanto, e quando não vale procurar.
- **A busca no site parte da peça em uso.** Antes o mínimo ignorava o que você já tem, e o site mostrava peças que pioravam a build.
- **Troca não é melhora:** peça que sobe a média derrubando em 5% ou mais algo que você pediu para melhorar aparece como "Troca", no fim da lista, e nunca como recomendação.
- **DPS no jogo:** o número grande agora é o que a tela do jogo mostra, sem inimigo. O dano contra o inimigo escolhido aparece ao lado, com o nome dele.
- **Rage e cargas:** dá para dizer com quanto a build luta. O Path of Building supõe zero.
- **Números completos**, como no jogo: 193.104, não 193 mil.
- **Entrar na conta:** botão em Ajustes e ao lado das buscas. A senha é digitada no site.
- **Fechar guarda a Forja perto do relógio:** as teclas no jogo continuam valendo. Dá para voltar ao jeito antigo em Ajustes.

Corrigido:

- A janela do mercado não passava na verificação da Cloudflare porque a própria Forja barrava um endereço dela. O mesmo valia para o Mobalytics.
- Fechar a janela principal encerrava tudo sem aviso. Agora `usuario/forja.log` registra por que o programa fechou.
- O nível de uma gema lido no jogo ficava errado depois de trocar uma peça que dá níveis.
- Voltar do site para o jogo apagava os filtros marcados no painel.
- Item mágico lido da tela perdia o nome e ficava em minúsculas.

## 1.3.0 (24/12/2026)

Imagens do jogo no lugar dos ícones genéricos, e o mercado oficial numa janela da Forja.

- **Imagens** de armas, armaduras, joias, únicos, habilidades, suportes, moedas, runas, essências, passivas e classes, na janela e nos painéis do jogo. Não vêm no programa: são baixadas quando aparecem e guardadas no seu PC. Dá para desligar em Ajustes.
- **Equipamento** no formato do personagem, com os dois conjuntos de armas, frascos, patuás e joias.
- **Comparar peça** em três partes: em uso, resultado e nova, com os atributos equivalentes alinhados e coloridos.
- **Melhorar uma peça:** escolha pela imagem da peça; candidatos com imagem, preço e DPS final.
- **Habilidades** com ícone, custo da principal, suportes que faltam e os que só você usa.
- **Árvore** com o desenho de cada passiva quando aproximada.
- **Dica** ao passar o mouse em peça e habilidade, igual em todas as telas.
- **Moedas** com o ícone ao lado do nome; a busca aceita siglas como div, ex e alch.
- **Pesquisar no site** abre numa janela da Forja. Quem usa o site é você; a Forja não lê nem clica. O navegador comum continua como opção em Ajustes.

Corrigido:

- Trocar de tela abria a nova já rolada, no meio, e em janela baixa o item ativo do menu ficava escondido.
- O pacote levava 30 MB de desenhos do jogo que vêm no Path of Building e não eram usados. Saíram.
- Em janela estreita, a tabela dos anúncios testados espremia o nome da peça.
- Na comparação, "36%" podia ser casado com "46%" mesmo havendo outro "36%".

## 1.2.0 (24/12/2026)

O programa serve para qualquer build, não para uma só.

- **Objetivos:** cada build guarda o que importa para ela. 19 prontos ou próprio, com pesos e mínimos. Perder dano deixou de ser piora quando o objetivo é outro. Build sem habilidade de dano também compara e melhora.
- **Avaliar item em três partes:** valor de mercado, compatibilidade com a build e potencial de crafting, na página e no painel do jogo.
- **Busca de preço para tudo:** armas, armaduras, joias, frascos, amuletos, gemas, waystones, tablets, relíquias, fragmentos e bases para craft, com os filtros certos de cada categoria já marcados. Itens não identificados e atributos "reduced" entram certo.
- **Melhorar uma peça** refeita: mede 28 números de cada atributo e ordena pelo objetivo.
- **Modo simples e avançado.** Quem já usava continua vendo tudo.
- **Itens em inglês ou português**, separado do idioma da tela.
- A árvore por cima do jogo acompanha enquanto a do jogo é arrastada.
- Textos em português neutro.

Corrigido:

- Trocar a arma de um conjunto tirava da conta a segunda mão do outro, e cetro contava como arma de duas mãos.
- "Não tem" em peça única que estava no segundo conjunto de armas.
- A busca abria com "The search is no longer valid" quando havia muitos filtros.
- Peso muito pequeno virava zero na busca de melhoria.
- Anel que copia o outro não mostrava nenhum atributo para melhorar.
- Uma linha de dano sem sentido aparecia em armas com a base diferente no Path of Building.

## 1.1.0 (24/12/2026)

Visual refeito e revisão geral.

- Saíram todas as texturas, molduras, ornamentos e letras medievais. Superfícies lisas, cores tiradas do Guia do Exilado, letra Source Sans 3, ícones de traço.
- Barra de cima com a build, a skill calculada, o inimigo e o DPS em qualquer tela. Menu em grupos, que encolhe e guarda a escolha.
- Resumo novo: ataque, defesa, peças, habilidades e o que falta do guia numa tela só.
- Conjuntos do Path of Building: troca de gemas, peças e árvore salvos dentro da build, sem sair da Forja.
- Melhorar uma peça: tabela que ordena por qualquer coluna, linha que abre com as defesas, ganho mínimo, item level, atributos para exigir ou não contar, e aviso quando a build muda depois da conta.
- Painéis no jogo ganharam página própria. O painel pode ficar preso no lugar.
- Tabelas de moedas e do histórico ordenam pelo cabeçalho.

Corrigido:

- O DPS da referência ficava velho depois de trocar o inimigo.
- Uma conta antiga podia apagar o aviso da conta nova, e duas tarefas juntas apagavam o aviso uma da outra.
- Conta impossível aparecia como "NaN"; agora diz "sem dado". Campo de número vazio ou fora do limite dava "Pedido inválido".
- Nome de peça com acento virava "?" depois de guardada.
- Aviso de erro continuava na tela depois de a tarefa seguinte dar certo.
- O painel aberto para ver continuava aberto fora do jogo depois que o jogo passava pela frente.
- A árvore por cima do jogo ficava na memória quando o jogo fechava, e o jogo fechado por trás de outra janela não era percebido.
- Painel que caísse não voltava a abrir.
- Terceiro anel e conjunto de armas 3 não apareciam no equipamento.
- A janela era maior que a tela em 1366x768 com o Windows a 200%.
- O arquivo do ajudante trazia o caminho das pastas de quem compilou.
- A barra da árvore criava um observador novo a cada mudança de tamanho.

## 1.0.2 (24/12/2026)

- Corrigido: "Não reconheci a base". As dicas do jogo ao lado do mouse (Inspect, Compare, Price Check) partiam a descrição em duas. A foto também espera soltar Shift e Alt, que mudam a descrição no jogo.
- Corrigido: arrastar a árvore do jogo movia as linhas da Forja mesmo quando o jogo ficava parado. O mouse não move mais o desenho; quem quiser liga "Mover junto quando eu arrasto".
- A busca filtra por DPS total, físico e elemental, ataques por segundo, crítico, armadura, evasão, escudo, bloqueio, espírito, vida e resistências somadas. Cada mínimo pode ser mudado.
- Botão "Comparar com o equipado" no painel de preço. A comparação mostra a diferença em DPS, além da porcentagem.
- O preço e a taxa em ouro da banca não entram mais como atributo da peça.

## 1.0.1 (24/12/2026)

Primeira rodada com o jogo de verdade.

- A árvore (Alt+T) se encaixa sozinha: acha posição e zoom numa foto. Mudou o zoom do jogo, botão Encaixar.
- Corrigido: a busca abria com "The search is no longer valid". O mercado mudou para pathofexile2.com em 18/12 e só aceita a consulta no endereço.
- Preço médio de únicos, runas, essências, gemas brutas e outros itens de troca, pelo poe.ninja.
- Preço de raros: com o mercado do jogo aberto, Ctrl+D ou F8 lê os preços da tela e mostra o valor do meio e a média. Ainda não testado com a tela real do mercado.
- Tecla nova, Ctrl+Shift+E: põe na build a peça que está embaixo do mouse. Tem Desfazer.
- Corrigido: a ficha lia mana 12 (a hora do chat) e espírito 0. Agora lê também escudo e resistências.
- Corrigido: aviso repetido no fim da comparação.
- A busca marca os atributos que mais pesam no preço, e não os quatro primeiros.

## 1.0.0 (24/12/2026)

- Programa refeito em Electron e Angular. O motor do Path of Building e o leitor de tela continuam, em processos separados.
- Build de referência com fases, do Mobalytics, Maxroll e Path of Building. Diferenças em ordem e progressão.
- No jogo: painel da build (Alt+B) e árvore por cima da do jogo (Alt+T).
- "Melhorar uma peça" compara vários candidatos colados e ordena por dano, vida ou custo.
- Corrigido: runa aparecia com peso 0% em "Quanto cada atributo pesa".
- Motor de contas usa 267 MB em vez de 403 MB.

Versões até 0.5: `../poe2-forja/CHANGELOG.md`.
