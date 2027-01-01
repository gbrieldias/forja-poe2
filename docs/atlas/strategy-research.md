# Pesquisa de estratégias do Atlas

Base de `dados/mapas/estrategias.json`. Pesquisa de 31/12/2026, para o patch 1.0.1 (liga Conquerors of Wraeclast). Só entrou o que foi escrito ou gravado na 1.0. Os textos abaixo são resumos.

## Como cada fonte foi lida

- **Vídeos:** pela transcrição do YouTube, com o minuto anotado. Ninguém assistiu às imagens. "Inteira" é a transcrição toda; "trechos" são as partes sobre Atlas.
- **Páginas:** por um leitor que resume. Os números não foram conferidos de forma independente.
- **Não abriram:** Mobalytics, poe2wiki, Reddit, Conquest Capped, dving, a nota 24689 do site oficial. Nada aqui vem deles.
- **Empyrian:** o vídeo da 1.0 que abriu ([W6AVysPAtdI](https://www.youtube.com/watch?v=W6AVysPAtdI), 28/12/2026) trata de comércio de Tablets. Não foi achada nenhuma metodologia ou planilha de farm dele na 1.0.
- **Vídeos indicados no pedido:** os cinco são de antes da 1.0, de 12/12/2024, 31/08/2025, 09/09/2025, 16/06/2026 e 09/09/2026. Serviram de contexto e não sustentam nenhuma regra.

## Progressão

| Fonte | O que sustenta | Onde |
|---|---|---|
| [GGG, notas da 1.0.0](https://pathofexile2.com/community/post/683), oficial | Ponto do Atlas vem de mapa de ícone e de missão da Fortress. Seis mapas só dão uma chance | lida num espelho |
| [Fubgun, progressão](https://www.youtube.com/watch?v=GahO1wpslg8), trechos | Ordem da missão, chefes para subir de tier | - |
| [Fubgun, Atlas e árvore](https://www.youtube.com/watch?v=bWgTECplAQQ), trechos | Waystone só sobe em mapa de chefe poderoso; o Doryani vende um tier abaixo do maior (0:25 a 1:17). Ordem da missão (1:25). Mapa especial dentro da Fortress dá 1 ponto, torre dá 2 (2:31). Corrupted Nexus dá 1 ponto do Doryani (6:42). Shrines cedo (9:46) | minutos ao lado |
| [GhazzyTV, depois da campanha](https://www.youtube.com/watch?v=J8eQQMGDiXo), inteira | A estrela com "1" é um ponto (4:16 a 5:29). Escolher uma mecânica só (6:07) | minutos ao lado |
| [Zizaran, no Maxroll](https://maxroll.gg/poe2/getting-started/atlas-tips-and-tricks), 11/12/2026 | Waystone alta no chefe, baixa na passagem; até 5 modificadores | página |
| [Output Lag](https://outputlag.com/guides/path-of-exile-2-atlas-passive-points/), 16/12/2026, comunidade | Contagem dos pontos | página |

**Discordância:** correr até o T15 ou subir com calma. A Forja não decide: é a prioridade da pessoa. Uma fonte antiga dizia 2 pontos por mapa de ícone; três da 1.0 dizem 1, e vale 1.

## Farms

| Farm | Autor e data | Pede | A favor | Contra e limites |
|---|---|---|---|---|
| Expedition | [Fubgun](https://www.youtube.com/watch?v=dhq32DLp5wM), 17/12/2026, trechos; [Farm of Exile](https://farmofexile.com/poe2/strategies) | defesa | cerca de 1,9 Div por mapa em cidade, medido pelo site | conteúdo difícil; com pouca defesa, sem Effectiveness |
| Ritual | [Fubgun](https://www.youtube.com/watch?v=YeWhDxU3HnU), 26/12/2026, trechos; [Maxroll](https://maxroll.gg/poe2/resources/ritual) | build média | chefe dentro do Ritual dá muito Tribute (8:12 a 8:28) | a corrente pede seis mapas ligados (5:52 a 6:44); medições curtas |
| Breach | [GhazzyTV](https://www.youtube.com/watch?v=KUCjr02v9jI), trechos; [Maxroll](https://maxroll.gg/poe2/currency/breach-rare-monster-farming-strategy); Farm of Exile | limpeza rápida | 3,7 Div por mapa em cidade, em 20 mapas | a versão de Rares pede a árvore cheia |
| Abyss | [RankedBoost](https://rankedboost.com/path-of-exile-2/farming/abyss/) e [Vtomes](https://vtomes.com/poe2/guides/1-0-farming-tier-list/), comunidade | pouco | barato para começar | morrer nas Abyssal Depths fecha a entrada |
| Delirium e chefes | [Fubgun](https://www.youtube.com/watch?v=IvokDm2JREA), inteira | dano e velocidade | Delirium nos mapas de passagem (2:25 a 3:55); chefe dá Splinters (3:19) | o Maxroll dá nota baixa à corrida de chefes com Delirium |
| Vaal Temple | [Milkybk_, no Maxroll](https://maxroll.gg/poe2/currency/vaal-temple-atziri-farming) | tempo | constante depois de montado | 25 a 30 horas para montar |
| Áreas corrompidas | [Fubgun](https://www.youtube.com/watch?v=uDnH7tmRPMw), trechos | build forte | 100% a mais de efetividade na área (1:21), que continua depois de limpa (1:46) | difícil, e não é para correr (8:46 a 9:02); os mapas acabam (6:32) |

Div por hora, custo e Tablets ficam em `dados/mapas/farms.json`, com as fontes de lá.

## O que foi descartado

- Expedition e Abyss juntos: a transcrição mostra duas estratégias no mesmo vídeo, não uma combinação.
- Rogue Exile levado ao altar do Ritual: não está claro na fonte.
- Nota por mapa ou por layout: nenhuma fonte da 1.0 traz, e a foto do Atlas não mostra o nome.
- Chance de drop e ganho previsto: ninguém publica, e a Forja não estima.

## Revisar

Mudou o patch ou passou de `vale_ate`: reler as fontes, subir `revisao` e rodar `npm test`.
