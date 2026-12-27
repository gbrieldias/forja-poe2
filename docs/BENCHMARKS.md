# Medições

24/12/2026, Ryzen 7 5700X, 32 GB, RTX 4060, Windows 11, programa empacotado. `node ferramentas/mede.mjs <pasta> <exe>`. Memória privada somada de todos os processos.

| | Meta | Medido |
|---|---|---|
| Janela pronta | | 0,3 a 0,6 s |
| Build calculada | | 3,6 a 5,2 s |
| Processador parado | < 0,5% | 0,01% |
| Placa de vídeo parada | perto de 0 | 0% |
| Memória, minimizado com o motor dormindo | < 200 MB | 110 MB |
| Memória, aberto com o motor carregado | < 350 MB | 441 MB, acima da meta |
| Painel da build aparece | < 150 ms | 16 ms |
| Árvore no jogo aparece | < 150 ms | 31 ms |
| Comparar peça pela foto, até aparecer o aviso de leitura | | 0,2 s |
| Leitura da foto | | cerca de 0,8 s |

O tempo do painel é até a janela ficar visível, medido de fora do programa, com jogo falso. Com o jogo real, a leitura de uma arma levou 1,3 s. Não houve medição do efeito no FPS.

A maior parte da memória é o Path of Building: com ele carregado o programa passa da meta em 91 MB.

Conferência com o Path of Building: 193 skills em quatro grupos de builds, maior diferença 0,23%, nenhuma build fora do limite.

## 1.0.2 e 1.1.0

Mesmos dados, programa empacotado. Abertura: 4 vezes cada, alternadas. O resto: uma medição cada, então diferença pequena pode ser variação.

| | 1.0.2 | 1.1.0 |
|---|---|---|
| Tela pronta | 279 a 308 ms | 282 a 300 ms |
| Build calculada | 4,2 s | 4,4 s |
| Memória, aberto | 433 MB | 441 MB |
| Memória, minimizado | 100 MB | 110 MB |
| Processador parado | 0,00% | 0,01% |

O redesenho não deixou o programa mais leve. Painel, árvore e comparar abrem no mesmo tempo da tabela de cima.

## 1.2.0

Programa empacotado, uma medição cada: tela pronta em 0,2 s, build calculada em 4,4 s, 445 MB aberto, 112 MB minimizado, 0,02% de processador parado. Igual à 1.1.0 dentro da variação; a memória aberta continua acima da meta de 350 MB.

Sem placa de vídeo (`--disable-gpu`) as telas abrem e a árvore desenha. Matriz de 43 casos: 71 a 77 s com 8 ou 9 processos. Só foi medido neste PC: não há teste em máquina fraca, com vários monitores ou no Windows 10.

## 1.3.0

Mesmos dados e mesmo PC, programa empacotado, duas medições: tela pronta em 174 e 195 ms, build calculada em 4,1 e 4,5 s, 454 e 460 MB aberto, 115 e 119 MB minimizado, 0,00 a 0,03% de processador parado. As imagens somaram de 9 a 15 MB com o programa aberto e de 3 a 7 MB minimizado. A memória aberta continua acima da meta de 350 MB; 311 a 314 MB são do Path of Building.

| | 1.2.0 | 1.3.0 |
|---|---|---|
| Instalador | 201,6 MB | 172,4 MB |
| Portátil, zip | 241,3 MB | 212,0 MB |

A queda vem dos desenhos do jogo que o Path of Building traz e que saíram do pacote. Em MB de um milhão de bytes.

## 1.5.0-beta.1, hoje 0.1.0 (25/12/2026)

Mesmo PC, programa empacotado, build pública de Deadeye.

| | 1.4.0 | 1.5.0-beta.1 |
|---|---|---|
| Janela pronta, 3 aberturas alternadas | 180 a 184 ms | 174 a 190 ms |
| Build calculada | 4,55 a 4,58 s | 4,54 a 4,58 s |
| Memória, aberto e parado | 435 MB | 436 MB |
| Memória, minimizado | 112 MB | 122 MB |
| Processador e placa de vídeo parados | 0,00% e 0% | 0,01% e 0% |
| Uma troca de peça simulada | 31 ms | 31 ms |
| Memória só do motor após 450 trocas seguidas | 758 MB | 616 a 619 MB |

- **40 anúncios colados:** de 1,9 a 2,7 s até a lista completa, cinco vezes seguidas. Parar responde em 3 ms. Trocar de build no meio leva 3,7 s e não deixa resultado velho na tela.
- **Todas as peças:** 40 e 57 s em duas builds calculadas ao mesmo tempo. Os resultados aparecem conforme ficam prontos. Deixar de fora as armas do conjunto que a habilidade não usa tirou cerca de um terço do trabalho.
- **Memória em uso pesado:** na 1.4.0 o motor sobe até cerca de 840 MB e para aí; não é vazamento. Limpar em passos maiores reduziu isso em 100 MB ou mais, por 2% a 3% a mais de tempo. Limpar tudo quando parado não devolveu memória ao Windows e foi descartado.
- A primeira abertura depois de instalar pode levar 3 s a mais, provavelmente pela conferência do antivírus. Aconteceu uma vez, não foi investigado.
- Continua acima da meta de 350 MB com o motor carregado.
- **0.1.0 contra 1.5.0-beta.1**, uma medição de cada: janela em 214 e 212 ms, build calculada em 4,18 e 4,14 s, 418 e 409 MB parado. Atualizar a portátil levou 3,4 s do clique até abrir de novo, com o arquivo neste PC.
- **Matriz de 43 casos:** 177 s em duas metades, com 8 processos. A medida antiga é de quando ela ainda não montava raras nem calculava únicos.

## 0.5.0, o visual novo (27/12/2026)

Mesmo PC, programa empacotado, mesma build, uma versão por vez. 0.4.0 e Premium: duas medições; os outros níveis, uma.

| | 0.4.0 | Econômico | Equilibrado | Premium |
|---|---|---|---|---|
| Janela pronta | 238 e 499 ms | 227 ms | 369 ms | 184 e 191 ms |
| Build calculada | 4,8 e 5,5 s | 4,3 s | 4,5 s | 4,2 e 4,3 s |
| Memória, aberto e parado | 421 e 425 MB | 425 MB | 432 MB | 431 MB |
| Memória, minimizado | 117 e 121 MB | 127 MB | 126 MB | 122 e 123 MB |
| Processador parado | 0,01 e 0,02% | 0,01% | 0,01% | 0,00 e 0,06% |
| Placa de vídeo parada | 0% | 0% | 0% | 0% |
| Painel desenhado, mediana de 8 | 10 ms | 11 ms | 11 ms | 9 ms |

- O visual novo custa de 4 a 10 MB com o programa aberto. Parado, não gasta nada a mais. A diferença entre os tempos está dentro da variação.
- A primeira medição do Premium foi descartada: 3,4% de processador e o motor acordado com a janela minimizada, como se alguém estivesse usando a janela. Não se repetiu nas duas seguintes. A causa não foi confirmada.
- O efeito do vidro no FPS, com o jogo aberto, não foi medido. Quem desfoca é o Windows, então esse custo não aparece nos processos da Forja.

## Encaixe da árvore (1.0.1)

Imagens gravadas do jogo real, com as linhas da própria Forja apagadas. Cobertura é a parte das ligações à vista com um traço embaixo.

| Imagem | Zoom achado | Cobertura | Tempo |
|---|---|---|---|
| zoom de abertura, 1440 / 1080 / 768 | 263% | 76 a 78% | 1,0 s |
| todo afastado, 1440 / 1080 / 768 | 100% | 82 a 85% | 1,0 s |
| recortes ampliados 1,5x e 2x | 150% e 200% | 81% e 80% | 1,0 s |
| 5 telas sem árvore | recusadas | | 0,6 a 1,0 s |
