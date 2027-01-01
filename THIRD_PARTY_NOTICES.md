# Licenças e créditos

A Forja PoE2 é um projeto independente. O código próprio usa a licença MIT (`LICENSE`; no pacote, `LICENSE.txt`). O que está listado aqui segue a licença de cada um. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

## Código adaptado

- **Guia do Exilado**, https://github.com/zahduk/guia-do-exilado, versão 0.12.2, commit `68c165c`. MIT, Copyright (c) 2026 Guia do Exilado contributors. Texto em `licencas/guia-do-exilado-MIT.txt`.
  Da versão no commit `305b480`, ainda MIT: a conta do valor estimado e o agrupamento de anúncios (`shared/anuncios.ts`), os lugares em que o registro do jogo é procurado (`main/src/client-log/registro-jogo.ts`) e o código, o nome e o ato das áreas da campanha (`dados/mapas/campanha.json`), que ele tirou do Exile-UI, MIT, Copyright (c) 2022 Lailloken, https://github.com/Lailloken/Exile-UI, texto em `licencas/exile-ui-MIT.txt`. A partir do commit `a8b57e1` a licença dele mudou e não permite reuso em outro projeto público: nada de lá em diante está aqui.
  Partes adaptadas: os cuidados do atualizador (tamanho, SHA-256 e download parado), leitura das fases de um código do Path of Building, acompanhar o arquivo da build, faixas de valores das peças, importação do Maxroll, catálogo de itens do Maxroll (`dados/itens-maxroll.json`), escala e arrasto da árvore por cima do jogo, frases do registro do jogo, a sequência de teclas que escreve um comando no bate-papo, a disposição da lista de melhorias em três partes, quais filtros a busca marca em cada categoria (`dados/categorias.json`), cores da interface (versão `70a2c38`). Nome, marca, imagens de classe e ícones deles não foram usados.
- **Path of Building Community (PoE 2)** 0.28.1: MIT, texto em `dados/pob/LICENSE.md`. Faz as contas, fora as poucas da Forja descritas em `docs/CALCULATIONS.md`. A aba Mercado executa, sem mudança, as janelas e contas de `TradeQuery.lua` e `TradeQueryGenerator.lua` (docs/POB_TRADE_PARITY.md). A pesquisa por soma de pontos segue a ideia de `TradeQueryGenerator.lua`, escrita de novo em `main/src/builds/analise.ts`. Código e dados sem modificação; as imagens dele não vão no programa nem no repositório; as da árvore passiva são baixadas de lá pelo programa, e as medidas do desenho dela seguem `PassiveTree.lua` e `PassiveTreeView.lua`.

- **The Grand Project**, https://github.com/Grandmask20/the-grand-project. MIT, Copyright (c) 2026 The Grand Project contributors. Texto em `licencas/the-grand-project-MIT.txt`. O caminho da leitura do Atlas (`main/src/game/atlas-visao.ts`): candidatos pelo brilho, traços seguidos um a um e parte dos limites. As capturas rotuladas dele treinaram `dados/atlas-visao.json`; nenhuma vai no programa. As amostras de ícone desse arquivo são 13 por 13 números tirados de ícones da Grinding Gear Games, só para comparar.
- `dados/maxroll-extra.json`: nomes das runas, do RePoE (https://repoe-fork.github.io/poe2/), e textos de atributos, do Path of Building acima.
- `dados/moedas.json`: códigos e nomes, do RePoE (https://repoe-fork.github.io/poe2/); efeitos de runas, soul cores e idols, do Path of Building acima; os de orbs, de https://github.com/natedunn/exile.sh (MIT, como a árvore do Atlas abaixo). Os textos são da Grinding Gear Games.

- **Árvore do Atlas** (`dados/mapas/atlas_arvore.txt`): dados de https://github.com/natedunn/exile.sh. MIT, texto em `licencas/exile-sh-MIT.txt`. Os textos do jogo são da Grinding Gear Games; os ícones não vão no repositório.
- **Genesis Tree** (`dados/mapas/genesis.json`): dados de https://github.com/natedunn/exile.sh, MIT, a partir do RePoE. Os textos do jogo são da Grinding Gear Games; nenhuma imagem vai junto.
- Ícones do menu de Craft, Tempo por mapa, Atlas, Rota e Vaal Temple: Lucide, ISC.

## Bibliotecas

- **Electron**: MIT. Inclui Chromium (BSD e outras) e Node.js (MIT); textos em `LICENSE.electron.txt` e `LICENSES.chromium.html`, ao lado do programa.
- **Angular**, **koffi**: MIT. **RxJS**: Apache-2.0. Textos em `licencas`.
- **LuaJIT** e **mlua**: MIT. Estas e as demais bibliotecas Rust do ajudante (MIT, Apache-2.0, ISC, Unlicense, Unicode-3.0): nomes, versões e textos em `licencas/rust.txt`.
- **ONNX Runtime** (`dados/ocr/onnxruntime.dll`): Microsoft, MIT, textos na mesma pasta. **ort**: MIT ou Apache-2.0.

## Dados e modelos

- **Textos do jogo em 10 idiomas** (`dados/catalogo.json`, `dados/idiomas`): montados a partir do Exiled Exchange 2, MIT, https://github.com/Kvan7/Exiled-Exchange-2 (versão a025aebe). A lista de atributos da busca (`dados/comercio.json`) vem do mesmo lugar.
- **Modelos de leitura** (`dados/ocr/*.onnx`): PP-OCRv6 e PP-OCRv5, do PaddleOCR, Apache-2.0, convertidos pelo RapidOCR, Apache-2.0. Sem modificação. https://www.apache.org/licenses/LICENSE-2.0
- **Builds prontas** (`dados/builds.json`): personagens públicos do poe.ninja, vindos do guia original.
- Nomes e textos do jogo pertencem à Grinding Gear Games.

## Arte

- **Imagens de itens, habilidades, moedas, passivas, classes e da árvore do Atlas**: da Grinding Gear Games. Não vêm no programa. São baixadas uma a uma, quando aparecem na tela, do RePoE (https://repoe-fork.github.io/poe2/) e do poe2db (https://poe2db.tw), e ficam só no PC de quem usa. Detalhes em `docs/IMAGENS.md` (no pacote, `IMAGENS.md`).
- **Lista de nomes das imagens** (`dados/imagens.json`): nomes e endereços montados a partir do RePoE e do poe2db; 14 pares de nome e arquivo de únicos vieram do Guia do Exilado, MIT. Sem nenhuma imagem dentro.
- **Ícones da interface**: Lucide, ISC, https://github.com/lucide-icons/lucide. Texto em `licencas/Lucide-ISC.txt`.
- **Letra**: Source Sans 3, da Adobe, SIL Open Font License 1.1, https://github.com/adobe-fonts/source-sans. Texto em `licencas/SourceSans3-OFL.txt`.
- **Letra do nome no topo, até a 0.19.1**: Cinzel, de Natanael Gama, SIL Open Font License 1.1, https://github.com/NDISCOVER/Cinzel. Texto em `licencas/Cinzel-OFL.txt`.
- **Logo e símbolo da Forja**: feitos para o programa.
