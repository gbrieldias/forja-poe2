# Navegação do Atlas

Uma foto do Atlas, por tecla ou por print, vira um grafo dos mapas que aparecem nela, e a Forja mostra por quais ir. Nada é lido da memória, do tráfego ou dos arquivos do jogo, e a Forja não clica nem move o Atlas.

## Caminho da foto

1. **Foto.** Alt+A tira uma, só da janela do jogo. Sem painel por cima: Windows + Shift + S e "Usar print copiado", ou "Abrir imagem". Não há temporizador nem leitura por evento do Client.txt.
2. **Preparo.** A imagem vai para 1080 de altura. Barras, globos e botões do jogo ficam de fora (`naBarra`).
3. **Mapas.** Cada ponto mais claro que a volta é candidato. Uma rede pequena, de 136 medidas e 36 unidades, diz se é mapa.
4. **Estado.** Pela cor do centro: verde é concluído, azul aceso é disponível, sem luz é ainda fechado. O resto fica "sem certeza".
5. **Mecânicas.** Os ícones acima do mapa são comparados com amostras de 13 por 13 números.
6. **Conexões.** De cada mapa, a leitura segue o tracejado âmbar, traço por traço, até o mapa seguinte. Estar perto não liga. Onde duas linhas se cruzam, só fica a mais certa.
7. **Rota** (`shared/navegador.ts`), pelas regras do objetivo (`shared/estrategias.ts`, `dados/mapas/estrategias.json`).
8. **Desenho** (`shared/tracado.ts`, `f-rota-atlas`).

A leitura roda à parte (`atlas-obreiro.ts`), só enquanto dura. A imagem fica na memória por até 15 minutos, para a tela da Forja, e nunca vai para o disco. Do que foi lido, ficam gravados a quantidade de mapas de cada mecânica, a hora e o mapa junto: posições, estados, ícones e linhas, por personagem e liga, em `mapas/atlas-junto.json`.

## Como a rota é escolhida

A pessoa escolhe um objetivo, guardado por personagem e liga. Sem escolha, vale o farm dela ou, sem farm, "Evoluir o Atlas". O objetivo é um conjunto de regras: condição, o que procurar, papel, motivo e fontes. A pesquisa está em [atlas/strategy-research.md](atlas/strategy-research.md).

**O que é proibido** não depende de nota: começar em mapa que não está disponível, passar por estado desconhecido, usar linha que não aparece. Conexão com nota abaixo de 0,6 só entra se não houver outro caminho, tracejada e com aviso.

**A conta** usa uma unidade só, um mapa feito, que é uma Waystone gasta. Os números são critério da Forja, e não aparecem na tela:

| Número | Valor | Por quê |
|---|---|---|
| Alvo do objetivo | 1 | a unidade |
| Ajuda no caminho | 0,35 | três pagam um mapa de desvio. Vale o dobro em "Mais oportunidades" e nada em "Mais rápido" |
| Desempate | 0,05 | nunca paga um desvio |
| Mapa a mais | 0,25; 0,5 no econômico | um alvo paga até quatro mapas, ou dois |
| Recomeçar de outro ponto | 0,35 vezes 0,75 a 1,75 | um alvo paga a quebra, uma ajuda não. Só até uns três mapas de distância |
| Evitar, guardar | 1,5 e 3 mapas | quanto se aceita andar a mais. Dobra em "Mais seguro" |

**A busca** faz um Dijkstra de tudo o que já entrou na rota e leva adiante as cinco melhores sequências. Contra escolher sempre o melhor da vez, em 60 grafos sorteados: melhor em 6, igual em 54, nunca pior. Num Atlas de 83 mapas leva de 2 a 15 ms. A mesma foto dá sempre a mesma rota.

**Build:** frágil é golpe elemental máximo abaixo de 5.500 ou defesa como o que segura os últimos mapas; forte, a partir de 9.000. São cortes da Forja. Sem a conta da build, as regras que dependem dela não valem.

**O que não se sabe** não vira certeza: tier e pontos do Atlas vêm do registro do jogo ou da mão da pessoa. Sem isso, a regra só vale se estiver marcada com `talvez`.

**Sem alvo na tela**, a rota abre mais do Atlas, e o texto diz isso. Os motivos saem de comparação: a rota mais curta, a rota sem as restrições, e o que sobra perto do fim. "Comparar rotas" traz até duas outras, só se forem mesmo diferentes.

A base se atualiza pelo repositório e só entra inteira: campo, ícone, condição ou endereço que a Forja não conhece recusa o arquivo.

## Desenho

- A forma diz o que é: ponta de lança no próximo, dois arcos abertos em volta dele, disco na passagem, losango no que se procura, duas barras no que vale guardar. A cor só reforça.
- A seta fica acima, ao lado ou embaixo, onde tapa menos. O nome e o número também procuram lugar.
- Três modos: Minimalista (só o próximo), Equilibrado (os próximos 3, 4 ou 5) e Avançado (tudo). Com mais de 110 mapas na tela, o Equilibrado mostra no máximo 3.
- O quadro é a única parte que recebe o mouse. "Atualizar rota" tira uma foto nova, uma por clique.

## Várias leituras num mapa só

Cada leitura continua sendo uma foto pedida pela pessoa. `shared/atlas-junto.ts` só as encaixa.

1. **Chão.** A câmera olha o Atlas inclinada, então arrastar não desloca a imagem por igual. Cada mapa passa para o chão, com inclinação de 0,00037 por ponto de altura, medida nas capturas. Ali o desenho inteiro anda junto.
2. **Encaixe.** Vale o deslocamento em que mais mapas caem uns sobre os outros, a até 16 pontos. Ele só é aceito com pelo menos 8 mapas repetidos e 55% dos que deviam aparecer na área em comum.
3. **O que fica.** Mapa lido de novo fica com o estado de agora. Mapa que devia aparecer e não foi visto perde um voto, e sai quando não sobra nenhum. Estado sem certeza não apaga o que já se sabia.
4. **Sem encaixe**, a leitura vira uma parte separada, com aviso. Uma leitura que toque duas partes une as duas. Ficam até quatro.
5. **Rota.** É planejada no chão, com tudo junto, e volta para a posição de cada mapa na última foto. Começar fora da tela pesa um pouco.

Medido em 31/12/2026, com as capturas do The Grand Project em oito combinações de tela e escala do jogo:

| | Resultado |
|---|---|
| Pares com área em comum | 24 de 24 encaixados, com 76% a 94% dos mapas repetidos no lugar |
| Três telas em sequência contra a primeira e a terceira direto | mesma posição, com até 1 ponto de diferença |
| Estado dos mapas repetidos | igual em todos, menos no máximo um por par |
| Pares de outros lugares | 460 tentativas, nenhum encaixe |

Dois pares a mais encaixaram: são as mesmas duas capturas, nos dois sentidos, com 16 mapas repetidos.

## Por que não outra técnica

| Técnica | Por que não |
|---|---|
| OpenCV ou OpenCV.js | Vários MB a mais, para operações que aqui são poucas e curtas em TypeScript |
| Modelo ONNX de detecção | Pede milhares de imagens rotuladas. Há 20 |
| SIFT ou ORB | Os mapas são pequenos, parecidos entre si e mudam de cor com o estado |
| Hough | As linhas são curvas e tracejadas |
| OCR | O Atlas só mostra o nome de um mapa com o mouse em cima |
| Python | Seria mais um programa para a pessoa instalar |

## Medidas

Feitas em 31/12/2026 com as 20 capturas de 1920x1080 do [The Grand Project](https://github.com/Grandmask20/the-grand-project). Cada captura foi lida por uma rede que não a viu no treino.

| | Achou | Do que achou, estava certo |
|---|---|---|
| Mapas | 95,3% (1305 de 1370) | 91,1% |
| Ícones, contando também os de mapa não achado | 84,5% (354 de 419) | 94,1% |

- Por mecânica: Expedition 43 de 43, Corrupção 29 de 31, chefe 146 de 171, chefe mais forte 19 de 24, Delirium 72 de 92, mapa único 11 de 12, Abyss 0 de 4. A névoa do Delirium esconde parte dos mapas.
- O gabarito não listava os mapas de moldura prateada. Eles foram acrescentados a partir do ícone (`ferramentas/atlas/gabarito.mjs`).
- Conexões: não há gabarito. Foram 1.410 certas e 491 duvidosas nas 20 capturas, conferidas só por amostra, olhando.
- Estado: não há gabarito. Os casos que mudaram na última correção foram olhados um a um.

O mesmo Atlas em outras resoluções, comparado com a leitura em 3840x2160 (três capturas de cada):

| Tela, com escala do jogo | Mapas | Mesmo estado | Mesmas conexões certas |
|---|---|---|---|
| 1920x1080, 100% | 222 de 244 | 221 de 222 | 112 de 132 |
| 2560x1440, 100% | 217 de 244 | 213 de 217 | 104 de 123 |
| 3840x2160, 67% | 220 de 244 | 216 de 220 | 105 de 126 |
| 3840x2160, 50% | 221 de 244 | 220 de 221 | 105 de 127 |
| 3840x2160, 33% | 214 de 244 | 211 de 214 | 88 de 123 |
| 2560x1440, 50% | 210 de 244 | 207 de 210 | 86 de 122 |
| 1920x1080, 67% | 215 de 244 | 213 de 215 | 78 de 121 |

Desde a 0.32.0, mapa a menos de 36 pontos de outro é descartado: saem 12 falsos e 5 de verdade. Nas mesmas 20 capturas: mapas 94,9% (1300 de 1370) e 91,9%; ícones 84,5% (354 de 419) e 94,1%.

**Na 1.0.1**, um print de verdade em 1920x1080, sem gabarito: 81 mapas, 11 ícones dourados reconhecidos e conferidos olhando. Os 20 prints antigos, que não têm ícone dourado, não deram nenhum falso. O mesmo print redimensionado:

| Tela | Mapas iguais | Erro médio | Maior erro |
|---|---|---|---|
| 1600x900 | 77 de 81 | 0,24 | 1,4 |
| 2560x1440 | 79 de 81 | 0,41 | 1,3 |
| 3440x1440, com faixas pretas dos lados | 79 de 81 | 0,41 | 1,3 |
| 3840x2160 | 80 de 81 | 0,55 | 1,8 |

Erro em pontos de uma tela de 1080. É redimensionamento, não captura nova: um ou dois mapas a mais ou a menos podem mudar a rota.

Tempo: cerca de 2,4 s por foto, de 1080 a 4K, num núcleo. Memória: até 109 MB a mais durante a leitura, devolvidos no fim. Sem leitura, nada roda.

## Limites

- As medidas com gabarito são de novembro de 2026, antes da 1.0. Da versão atual há um print só.
- Sem nenhuma captura: ultrawide, 1366x768, HDR, cliente em português, e os ícones de Ritual, Breach, Vaal Beacon, Irradiated, Essence, Shrine, Strongbox, Azmeri Spirit e Abyssal Depths. Esses usam só a arte do ícone como modelo.
- O bate-papo por cima do Atlas tapa mapas, e as letras laranja podem passar por tracejado. A faixa do painel de lacaios, no meio embaixo, é ignorada sempre.
- O ícone dourado é reconhecido pela moldura: a Forja sabe que dá ponto, não qual mapa é. Um com o desenho fora do centro da moldura não foi achado.
- Chefe comum e chefe mais forte às vezes se confundem. Torres, cidades, Citadels e castelos não são reconhecidos.
- O nome do mapa não aparece na foto: não há filtro por layout, nem aviso de qual mapa só dá uma chance.
- O encaixe das leituras foi medido em capturas de antes da 1.0. Com outro zoom não há medida: se não encaixar, a leitura fica separada.
- O que foi lido antes pode ter mudado. Estado e ícones só se atualizam quando a região é lida de novo.
- A rota no jogo some com clique fora do quadro, Esc, setas, WASD, troca de janela, janela movida ou depois de 90 s. A roda do mouse não é percebida: depois de mudar o zoom, aperte a tecla de novo.
- A GGG pede que a leitura da tela seja por tecla, uma por vez, e a Forja faz assim. A documentação dela não fala de desenho por cima do jogo. Quem preferir não ter nada por cima usa o print.

## Refazer o modelo

`ferramentas/atlas/LEIA-ME.md`. Mexeu em `atlas-visao.ts` ou no modelo: `npm test` e as medidas de novo.
