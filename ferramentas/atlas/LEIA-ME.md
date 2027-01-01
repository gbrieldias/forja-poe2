# Como o modelo da Navegação do Atlas é feito

Estes programas geram `dados/atlas-visao.json` e medem a leitura. Só são usados no desenvolvimento, e precisam de capturas rotuladas, que não estão neste repositório: elas têm arte do jogo.

1. Copie esta pasta para uma pasta de trabalho fora do projeto.
2. Coloque nela `refatlas/the-grand-project`, uma cópia de https://github.com/Grandmask20/the-grand-project (MIT).
3. No projeto, gere a leitura num arquivo só: `npx esbuild main/src/game/atlas-visao.ts --bundle --format=esm --platform=node --outfile=<pasta>/vis.mjs`.
4. Na pasta de trabalho:
   - `electron arte.cjs`: abre as artes dos ícones, para os tipos que não aparecem em nenhuma captura.
   - `node feat.mjs 0 1`: tira as medidas de cada ponto candidato, com variações de luz, zoom e resolução.
   - `node treina.mjs 0 5` até `4 5`: cinco redes, cada uma sem ver um quinto das capturas. `node treina.mjs 99 5`: a rede que vai no programa.
   - `node icones.mjs` e `node monta.mjs`: as amostras dos ícones e o `modelo.json`.
   - `. ./roda.sh; roda 0.6`: mede cada captura com a rede que não a viu.

As medidas atuais estão em `docs/ATLAS.md`.

O ícone dourado que dá ponto do Atlas é achado só pela moldura (`moldura` no modelo), porque o desenho do meio muda de um mapa para outro. Mudou ali, confira também que as capturas de antes da 1.0 continuam sem nenhum.
