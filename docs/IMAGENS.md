# Imagens do jogo

## De quem são

As imagens de itens, habilidades, moedas, passivas e classes são da Grinding Gear Games. Nenhuma fonte encontrada autoriza por escrito que outro programa as distribua, e licença de código (MIT do Guia do Exilado, do Path of Building ou do RePoE) não dá direito sobre a arte. Por isso:

- **O programa não leva nenhuma imagem do jogo.** Leva só a lista de nomes e endereços (`dados/imagens.json`).
- Cada imagem é baixada quando aparece na tela pela primeira vez e fica guardada só no PC de quem usa. Dá para desligar e para apagar em Ajustes.
- Para reconhecer os suportes na foto do painel de habilidades, ele leva `dados/icones-gemas.json`: uma amostra borrada de cada ícone (16 por 16 pontos nos suportes, 12 por 12 nas habilidades), feita por `ferramentas/icones-gemas.py`, e a de 14 suportes conferidos numa foto do painel, porque em alguns a arte publicada não é a do jogo. Serve só para comparar e nunca aparece na tela.
- Para reconhecer as salas e as cartas na foto do console do Vaal Temple, leva `dados/icones-templo.json`, com amostras iguais (`ferramentas/icones-templo.py`). Os ícones que aparecem na tela são baixados do poe2db, um a um, como os outros.
- Nada é tirado dos arquivos do jogo instalado, nada é desenhado por inteligência artificial e nada é inventado.
- Se a GGG ou um dos sites pedir, basta tirar o endereço de `FONTES`, em `main/src/imagens/catalogo.ts`.

A cópia do Path of Building em `dados/pob` traz ícones de gema e desenhos de interface. A Forja não usa nenhum, e desde a 1.3.0 eles ficam fora do instalador e da versão portátil (`filter` no `package.json`; `ferramentas/portatil.mjs` recusa o pacote se algum aparecer). As 43 builds da matriz dão os mesmos números com e sem eles. Os pacotes de 1.0.0 a 1.2.0 ainda os levam.

## De onde vêm

| Fonte | O que |
|---|---|
| RePoE, `repoe-fork.github.io/poe2` | itens, únicos e ícones de gemas, na versão atual do jogo |
| poe2db, `cdn.poe2db.tw/image` | passivas, ilustrações de classe e ascendência, e a árvore do Atlas |
| Path of Building, `raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2` | a tela da árvore passiva: ícones, molduras, desenhos dos grupos, anel do centro e classes |

## A árvore passiva

- `dados/arte-arvore.json` diz de que arquivo e camada sai cada imagem, com o tamanho e o SHA-256 de cada arquivo. Só endereços; feito por `ferramentas/gera-arte-arvore.mjs`, que precisa de um clone na mesma versão de `dados/pob`. Atualizou o Path of Building: rode de novo.
- `main/src/imagens/arvore.ts` baixa 14 arquivos (73 MB, dos quais 49 MB são os quadros de classe) quando a tela da árvore abre, sempre da mesma versão, confere e guarda em `imagens/arvore`. O painel por cima do jogo só usa o que já foi baixado.
- As imagens chegam à tela ainda comprimidas (BC1 e BC7). Quem abre é a placa de vídeo, por WebGL, em `renderer/src/app/shared/arvore-poe.ts`, que também desenha. Imagens desligadas, sem internet ou placa que não as abre: fica o desenho simples de `desenho-arvore.ts`.
- Nesta tela as molduras, linhas e fundos são os do jogo, a pedido (27/12/2026). A regra contra ornamento continua valendo para o resto do programa.

## A árvore do Atlas

- `main/src/imagens/atlas.ts` traz só os nomes dos desenhos, na ordem da coluna `g` de `dados/mapas/atlas_arvore.txt`. Cada um é baixado do poe2db quando a tela abre, pelo mesmo serviço e com os mesmos limites dos itens.
- `renderer/src/app/shared/arte-atlas.ts` desenha ícones, molduras (fechada, dá para pegar, pega), começo e fundo de cada liga. O que ainda não chegou, ou tudo, com as imagens desligadas, sai no desenho simples.
- Como na árvore passiva, as molduras do jogo valem só nesta tela, a pedido (29/12/2026).

## Como um item acha a imagem

A tela só diz quem é o item, sempre em inglês (`shared/identidade.ts`), e pede `forja://app/arte-jogo/<tipo>`. `resolve` decide, nesta ordem:

1. Único e relíquia: a arte própria, pelo nome. Sem arte própria, fica sem imagem; nunca usa a da base.
2. Raro: pela base. O nome sorteado não importa.
3. Mágico: pela base que está dentro do nome.
4. Moeda, runa, essência, waystone: pelo nome.
5. Gema: ícone da habilidade. Suporte de linhagem usa o desenho da gema, como no jogo. Companheiro e espectro usam o da gema que os cria.

Não achou: contorno discreto no mesmo tamanho, o texto continua, e o nome vai para a lista de faltas em Ajustes.

## Guardar e atualizar

- Até 120 MB em `%LOCALAPPDATA%\Forja PoE2\imagens`; sai a que não é usada há mais tempo. Vale 90 dias; sem internet, a vencida ainda serve.
- No máximo 6 buscas ao mesmo tempo, sem repetir a mesma, 15 s de prazo e 3 MB por arquivo. O conteúdo é conferido: página de erro com nome de imagem não entra.
- "Atualizar a lista", em Ajustes, monta um catálogo novo a partir do RePoE. Só troca se vier inteiro e sem encolher; senão o que funciona continua.
- Liga nova: `node ferramentas/gera-imagens.mjs`, depois `npm test`.

## Cobertura medida em 24/12/2026, jogo 1.0.1.2.2

"Tem imagem" quer dizer que o nome leva a um arquivo que existe na lista do site.

| | Com imagem |
|---|---|
| Bases do Path of Building | 1906 de 1910 |
| Únicos do Path of Building | 498 de 499 |
| Gemas | 1246 de 1248 |
| Passivas da árvore | 5388 de 5407 |
| Moedas e outros itens da economia no poe.ninja, 14 listas | todos os 676 |
| Peças, joias e habilidades de 40 builds de todas as classes | todas, menos os dois suportes abaixo |

**Se a imagem é a certa:** comparação ponto a ponto com as imagens que o Guia do Exilado traz. Ficaram quase idênticas 1626 de 1768 bases e 503 de 509 únicos; 1233 de 1289 gemas têm o mesmo nome de arquivo. As diferentes foram olhadas uma a uma: é o mesmo item com arte mais nova. O teste `imagens.test.ts` também confere que cada tipo de peça aponta para a pasta certa do jogo.

**Sem imagem no site:** Runemastered Torment Jacket, Energy Blade (uma e duas mãos), Keyblade, Oisin's Oath, Morrigan's Insight, Silver Wolves Heirloom, Mastered Domain e 19 passivas.

**Limites:** Grip of Kulemak tem 5 artes e aparece sempre a primeira; Guiding Palm e Grand Spectrum só mostram a arte quando os atributos ou a base dizem qual é.
