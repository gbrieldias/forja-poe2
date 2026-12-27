# O que a Grinding Gear Games permite, e o que isso muda na Forja

Conferido em 25/12/2026 na documentação oficial, https://www.pathofexile.com/developer/docs.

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

## O que a Forja faz no lugar

1. Calcula o que a peça precisa ter e monta a pesquisa.
2. Abre o site oficial numa janela isolada. A pessoa entra na conta e vê a lista.
3. A pessoa clica em "Trazer para a Forja", na barra da janela. O clique usa o Selecionar tudo e o Copiar do navegador, uma vez, e o programa lê a área de transferência. Ctrl+A e Ctrl+C na página fazem o mesmo. A ordem da lista também é escolhida pela pessoa: a Forja só diz onde clicar. Nada é copiado ao abrir a página, ao rolar nem por tempo: sem clique seria consulta automática do site.
4. Cada anúncio é separado, os repetidos saem, e todos são simulados na build.

O que se perde em relação à busca direta: os anúncios vêm só da parte da página que já abriu, não há como avisar que um item foi vendido, e não há link para um anúncio específico. "Voltar aos anúncios" reabre a pesquisa.

Os únicos não dependem disso: o preço médio vem do poe.ninja e a conta é automática.

## A tela Currency

Endereço: `https://web.poecdn.com/api/currency-exchange/poe2/<hora em segundos>`. Só quando a pessoa aperta "Atualizar agora", dez arquivos: as 7 últimas horas fechadas e 3 de uma semana antes. A hora em andamento não existe ainda.

- De cada par, somam-se as quantidades trocadas (`volume_traded`) da liga, nos dois sentidos. Cotação do Exalted Orb e do Chaos Orb: quanto se deu deles por 1 Divine Orb.
- Valor de um item: tudo o que se pagou por ele em Divine, Exalted e Chaos, em Divine Orb, dividido pela quantidade. "7 dias" compara com a semana anterior.
- Item sem troca nessas horas fica com o preço e a data que tinha. Abaixo de 1 Divine Orb trocado, a tela avisa que o preço é duvidoso.
- Hora que falta é pulada. Pausa pedida pelo site ou duas quedas seguidas encerram, e os preços antigos continuam.

Códigos, nomes e efeitos ficam em `dados/moedas.json`, feito por `ferramentas/gera-moedas.mjs`.

## Quando o registro reabrir

O modelo do personagem já está pronto para isso: a resposta de `/character/poe2/<nome>` (peças, gemas, joias, passivas, conjuntos e bônus de missão) entraria em `main/src/builds/personagem.ts`, no lugar do registro do jogo e das cópias. Não há botão nem código de conexão no programa: nada finge funcionar.

1. Pedir o registro pelo caminho indicado na documentação, com nome, descrição, contato e os dados que o programa usa.
2. Tipo **cliente público**: programa instalado no PC não guarda segredo. Usa PKCE e retorno para um endereço local.
3. Permissões mínimas: `account:characters` para trazer a build e `account:leagues` para a liga. Nada mais.
4. O acesso vale 10 horas, e a renovação, 7 dias. Guardar cifrado no PC (`safeStorage` do Electron) e apagar quando a pessoa sair.
5. Identificar-se como a documentação pede: `OAuth {id}/{versão} (contact: …)`, com o contato do projeto.
6. Obedecer aos cabeçalhos `X-Rate-Limit-*` e `Retry-After`.
7. O identificador do programa é público e pode ficar no código. Nenhum segredo entra no repositório nem no pacote. Não usar o identificador de outro projeto.

Se um dia houver endereço oficial de anúncios, ele entra em `main/src/builds/melhorias.ts`: a fila, os repetidos, o cálculo e a tela já não dependem de onde o texto veio.
