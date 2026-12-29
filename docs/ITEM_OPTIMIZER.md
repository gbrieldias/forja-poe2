# Avaliar e melhorar peças

Serve para qualquer build que o Path of Building calcule. Nada aqui supõe classe, habilidade ou tipo de arma.

## Três respostas

| | Pergunta | De onde vem |
|---|---|---|
| Valor de mercado | Quanto pedem por ele? | preço escrito no item, poe.ninja, ou busca no site oficial. Não olha para a build |
| Na sua build | Ajuda este personagem? | simulação no Path of Building, julgada pelo objetivo |
| Potencial de crafting | O que ainda dá para fazer? | dados de atributos do Path of Building: espaços livres, tiers, nível do item, o que cada moeda faz. Sem chance nem custo, que ele não calcula |

Waystone, tablet, relíquia, gema e moeda não entram em build: têm só valor de mercado.

## Objetivo

Cada build guarda o seu: 20 prontos (equilíbrio, dano por segundo, por uso, na rajada, contínuo, sobrevivência, vida, escudo, resistências, movimento, raridade e outros) ou próprio, com peso para cada uma das 29 medidas. O ganho é a média das variações com esses pesos. Medida que já é porcentagem conta em pontos.

**Mínimos:** "resistência a fogo não pode ficar abaixo de 75". Troca que quebra um mínimo ganha o selo próprio e vai para o fim da lista. Se a build já estava abaixo, só avisa.

## Melhorar uma peça

Lista à esquerda, ficha da peça no centro e o que muda na build à direita. "Todas as peças" olha a build inteira, menos as armas do conjunto que a habilidade não usa: essas são calculadas quando você as escolhe na lista.

1. **Únicos:** os que o poe.ninja lista na liga e cabem no espaço são simulados um a um, sem ninguém pedir. O preço é o médio.
2. **O que a rara precisa ter:** o Path of Building testa cada atributo possível no espaço e monta uma rara com os que mais rendem no objetivo. Se nem ela melhora, a tela diz que não vale procurar.
3. **Buscar melhorias:** abre a busca oficial com pontos pelo que cada atributo rende. O mínimo parte da peça em uso (CALCULATIONS.md). As linhas marcadas em "Manter na peça nova" viram exigência, com qualquer valor: quem garante o ganho são os pontos. Elas ocupam os lugares delas na rara sugerida. Runas ficam de fora, e linha sem filtro no site aparece apagada. Se a consulta passar do tamanho que o site aceita, saem os atributos que menos rendem.
4. **As melhores primeiro:** o endereço da busca não aceita ordem, e o site abre pelo menor preço. Um clique em "Sum", embaixo de um anúncio, ordena pelos pontos. A Forja confere pela soma de cada anúncio e avisa se a página veio em outra ordem.
5. **Trazer os anúncios:** na janela do mercado, o botão "Trazer para a Forja" (no navegador de sempre, Ctrl+A e Ctrl+C). A Forja separa os anúncios, tira os repetidos e calcula cada um, com progresso e botão de parar. Os prontos já aparecem. Copiar mais abaixo na página soma à lista. Também dá para colar à mão uma página, um anúncio ou peças copiadas no jogo.
6. **Ordenar e filtrar** não consulta nada de novo: melhor para a build, vale o preço, DPS, sobrevivência, dano e defesa, menor preço; só as que melhoram; ganho mínimo; origem.
7. **Ações:** comparar por inteiro, usar na build, guardar no histórico, copiar o item, voltar aos anúncios, tirar da lista.

- **Preferências** de preço, ganho, nível do item, corrompidos e atributos exigidos ficam gravadas em cada build, e as do lugar valem para a categoria. "Filtros recomendados" volta ao que a Forja sugere.
- **A build mudou:** os anúncios são recalculados sozinhos.
- **Nunca viram recomendação:** peça que quebra um mínimo, que sacrifica algo que você pediu, que derruba 5% ou mais do DPS da tela do jogo quando o objetivo é dano, ou que fica no conjunto de armas que a habilidade não usa.
- **Não lido não some:** linha ou peça que não deu para entender aparece em "fora da conta", com o motivo.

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
