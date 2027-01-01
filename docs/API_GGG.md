# O que a Grinding Gear Games permite, e o que isso muda na Forja

Conferido em 28/12/2026 na documentação oficial, https://www.pathofexile.com/developer/docs.

## A limitação

Não existe endereço oficial que devolva anúncios de itens do Path of Exile 2 para outro programa.

| Caminho | Situação |
|---|---|
| Busca de anúncios do Path of Exile 2 | não está na documentação |
| Public Stashes | só Path of Exile 1, e só para serviços aprovados |
| Endereços internos do site (`/api/trade2`) | a documentação diz que pedidos de acesso serão negados; descobrir e usar endereços não documentados contraria os termos |
| Personagem do Path of Exile 2 (`/character/poe2`) | existe, exige um programa registrado e a autorização da pessoa |
| Registro de programas novos | suspenso: a GGG diz que não consegue processar pedidos agora |
| Currency Exchange | histórico público da troca de moedas, um arquivo por hora fechada, sem cadastro nem autorização; não traz equipamentos. É de onde saem os preços da tela Currency |

Outros programas consultam o endereço interno com a sessão da pessoa. Isso não prova autorização, e a Forja não faz.

### O que falta, com precisão

| O que não dá para fazer | Do que depende |
|---|---|
| Receber os anúncios sem carregar a página do site | de um recurso documentado que devolva anúncios do Path of Exile 2. Hoje não há endereço nem permissão (*scope*) para isso: as de Path of Exile 2 são ligas, classificação, personagens e filtro de itens |
| Avisar na hora em que um item é anunciado | do mesmo recurso. O aviso ao vivo do site é um canal interno dele, também fora da documentação |
| Pedir qualquer um dos dois com a conta da pessoa | do registro de programas, que está suspenso, e de a GGG criar a permissão |

O Guia do Exilado mostra a lista sozinho porque chama `/api/trade/search` e `/api/trade/fetch` com o cookie de sessão da pessoa, e `/api/trade/live` para o aviso. É a única parte dele que a Forja não reproduz. O resto (filtros, leitura, conversão, estimativa, lista, comparação) não depende disso e está pronto.

## O que a Forja faz no lugar

1. Calcula o que a peça precisa ter e monta a pesquisa.
2. Abre o site oficial numa janela isolada. A pessoa entra na conta e vê a lista.
3. A pessoa clica em "Trazer para a Forja", na barra da janela. O clique lê o texto da lista que está na página, uma vez. Ctrl+A e Ctrl+C na página fazem o mesmo. A ordem da lista também é escolhida pela pessoa: a Forja só diz onde clicar.
   - **No preço de um item, a página abre fora da vista (0.18.1, pedido do usuário em 29/12/2026).** Um clique em "Pesquisar" carrega uma página oficial, com a conta que a pessoa deixou aberta nela, e lê a lista uma vez. "Trazer mais" rola a página uma vez, e o próprio site busca os seguintes. Quem faz os pedidos é a página, os mesmos de quem a abre num navegador: a Forja não chama os endereços internos. Se o site pede a conta, uma verificação ou não responde em 20 segundos, a janela aparece e quem resolve é a pessoa. Nada se repete por tempo nem sem clique.
   - **Em Melhorar equipamento também, desde a 0.20.0 (pedido do usuário em 29/12/2026).** Um clique em "Buscar" carrega uma página. Como o site abre pelo menor preço, a Forja clica uma vez em "Sum", num anúncio, e uma segunda só se a ordem vier invertida. É o único clique dela na página. O Conselheiro nunca faz mais de uma pesquisa por clique da pessoa.
   - Isto não tem aprovação da GGG, e a página é carregada e lida por um programa. Quem preferir ver a janela desliga em Ajustes, Mercado oficial.
4. Cada anúncio é separado e os repetidos saem. No preço de um item, a lista aparece na Forja, com o valor estimado. Em Melhorar uma peça, todos são simulados na build.

O que se perde em relação à busca direta: os anúncios vêm só da parte da página que já abriu, não há como avisar que um item foi vendido nem que um novo apareceu, e o site não tem endereço para um anúncio. "Ver esta peça no mercado" (0.24.2) contorna isso sem pedir nada a mais: abre a página com a base e os valores da peça, dois por cento para cada lado, e aceita que uma linha não bata. Podem vir junto peças quase iguais, e uma já vendida deixa a lista vazia. Quem compra é a pessoa, no site. "Todos os anúncios" reabre a pesquisa inteira.

Os únicos não dependem disso: o preço médio vem do poe.ninja e a conta é automática. A aba Únicos, em Currency, usa as mesmas listas; a pesquisa por modificador é a de sempre, uma por clique da pessoa.

### Os preços do poe.ninja

O poe.ninja [pede](https://poe.ninja/docs/api) que programa de computador não chame a API dele direto, e sim por um servidor próprio. Desde a 0.26.0 a tarefa `.github/workflows/precos.yml` baixa as 21 listas da liga atual, da hardcore dela e da Standard, no máximo uma vez por hora e com pausa entre os pedidos, e publica no ramo `precos` só os campos que a Forja usa. O programa lê de lá. Se o poe.ninja recusar, a tarefa para e a publicação anterior continua, com a hora dela. O agendamento do GitHub pula horários, então cada execução marca a seguinte: o trabalho `proxima` espera o temporizador de 55 minutos do ambiente `precos` (Settings, Environments, Wait timer) e chama a tarefa de novo. Sem o temporizador, ele avisa e para, e só o agendamento continua. O GitHub desliga tarefa agendada de repositório parado há 60 dias.

## A cotação das moedas

Endereço: `https://web.poecdn.com/api/currency-exchange/poe2/<hora em segundos>`. É a API pública de trocas de moeda que a GGG documenta, sem conta nem chave. Traz as trocas que aconteceram, uma lista por hora fechada, de todas as ligas juntas. A hora em andamento não existe ainda.

- **Quando:** ao abrir, e dali em diante quando sai uma hora nova. A primeira vez pede dez listas: as 7 últimas horas e 3 de uma semana antes. Depois, uma por hora. Pausa pedida pelo site (`Retry-After`) é respeitada.
- **O que conta:** as quantidades trocadas (`volume_traded`) de cada par, na liga da build, nos dois sentidos. Os campos `ratio` e `stock` não são explicados pela GGG e não são usados.
- **Exalted e Chaos por Divine Orb:** o que foi pago dividido pelo que foi recebido, na hora mais nova que tenha 100 Divine Orbs trocados; com menos, junta horas anteriores. Hora com preço mais que o dobro, ou menos que a metade, do preço do meio fica de fora.
- **Os outros itens:** um preço por hora e por moeda (Divine, Exalted e Chaos) das 3 últimas horas, ou de mais horas até juntar 60 Divine Orbs. Vale a média da metade do meio: o quarto mais barato e o quarto mais caro das quantidades saem, para uma compra grande fora do preço não mudar a cotação.
- **Moeda grande demais para o item pesa menos.** Não existe troco: quem paga 1 Chaos Orb por algo que vale um décimo dele não está dizendo o preço. O peso de cada moeda é o valor do item nela, no máximo 1. Nas 676 cotações que o poe.ninja também tinha em 31/12/2026, 16h UTC, a diferença típica foi de 3,8% nos itens com mais de 100 Divine Orbs trocados, e de 7% nos outros. Sem isso, os outros ficavam 30% ou mais acima.
- "7 dias" compara com a semana anterior.
- Item sem troca nessas horas fica com o preço e a data que tinha. Abaixo de 1 Divine Orb trocado, a tela avisa que o preço é duvidoso.
- Sem a troca oficial, vale a média do poe.ninja, e a tela diz. Sem nenhuma das duas, não há conversão: nada é inventado.
- Com mais de três horas, a cotação aparece como antiga.

## Quando o registro reabrir

O modelo do personagem já está pronto para isso: a resposta de `/character/poe2/<nome>` (peças, gemas, joias, passivas, conjuntos e bônus de missão) entraria em `main/src/builds/personagem.ts`, no lugar do registro do jogo e das cópias. Não há botão nem código de conexão no programa: nada finge funcionar.

1. Pedir o registro pelo caminho indicado na documentação, com nome, descrição, contato e os dados que o programa usa.
2. Tipo **cliente público**: programa instalado no PC não guarda segredo. Usa PKCE e retorno para um endereço local.
3. Permissões mínimas: `account:characters` para trazer a build e `account:leagues` para a liga. Nada mais.
4. O acesso vale 10 horas, e a renovação, 7 dias. Guardar cifrado no PC (`safeStorage` do Electron) e apagar quando a pessoa sair.
5. Identificar-se como a documentação pede: `OAuth {id}/{versão} (contact: …)`, com o contato do projeto.
6. Obedecer aos cabeçalhos `X-Rate-Limit-*` e `Retry-After`.
7. O identificador do programa é público e pode ficar no código. Nenhum segredo entra no repositório nem no pacote. Não usar o identificador de outro projeto.

Se um dia houver endereço oficial de anúncios, ele entra em `main/src/builds/melhorias.ts` e em `precosCopiados`, de `main/src/builds/forja.ts`: a fila, os repetidos, o cálculo e a tela já não dependem de onde o texto veio.
