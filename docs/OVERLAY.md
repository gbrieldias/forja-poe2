# Painéis no jogo

| Tecla | O que faz |
|---|---|
| Alt+B | sua build: visão geral, gemas, peças, passivas, números, fases, notas, diferenças |
| Alt+T | árvore da referência por cima da do jogo |
| Ctrl+Shift+C | avaliar a peça embaixo do mouse, a começar pela build; valor e crafting nas outras abas. Em Waystone, o perigo dela para a build |
| Ctrl+Shift+E | pôr na build a peça embaixo do mouse; pergunta o lugar quando há mais de um |
| Ctrl+D | avaliar o item, a começar pelo valor, com a lista de anúncios e o valor estimado depois de trazidos; com o mercado do jogo aberto, a média dos preços da tela; com o painel Runeshape Combinations, o valor de cada prêmio |
| Alt+U | o que melhorar no espaço: o conselho, o que mais rende e a pesquisa recomendada |
| Alt+C | a peça que está em craft já tem o que você escolheu? |
| Alt+G, Alt+E, Alt+S | abre a build em gemas, peças ou números |
| Alt+V | o tabuleiro do Vaal Temple: marca as cartas e mostra em que casa pôr cada uma; abre sempre no tamanho do painel completo |
| Alt+A | uma foto do Atlas aberto: seta no próximo mapa, rota numerada e o motivo ([ATLAS.md](ATLAS.md)) |
| Alt+N | mostrar ou tirar o quadro do que fazer agora |
| F5 | ir para o hideout: escreve `/hideout` no bate-papo |
| F8 | ler habilidades ou ficha abertas na tela |
| F11 | mostrar ou esconder |

As teclas mudam em Painéis no jogo, que avisa se houver repetida ou já usada por outro programa. Só são registradas com o jogo na frente, e a combinação não chega ao jogo (SECURITY.md): o D de Ctrl+D não faz o personagem andar. Quem já estava com a tecla apertada antes do Ctrl continua andando até soltar.

**Filtros da árvore:** a legenda são botões. Build seguida, já tem, só na sua, futuros, fases anteriores e destaque de chaves e joias ligam e desligam, e a escolha fica gravada.

- O painel é uma janela comum por cima do jogo. Abrir não tira o teclado dele. Ao clicar num campo, numa lista ou numa busca do painel, o teclado passa para o painel; volta ao jogo com Enter, Esc, ao escolher na lista ou ao clicar fora do campo. O jogo precisa estar em janela ou tela cheia sem borda. Nada entra no processo do jogo.
- O painel de item abre do lado oposto ao mouse, para não tapar o item. Com o alfinete ligado, abre sempre no mesmo lugar e não arrasta nem estica.
- Peças, habilidades e moedas aparecem com a imagem do jogo, a mesma já guardada para a janela principal.
- "Pesquisar no site" abre a janela do mercado por cima do jogo. Ela pega o foco, porque é você quem usa.
- **Fundo de vidro:** o desfoque é o material acrílico do Windows 11 22H2 ou mais novo, pedido por `main/src/windows/vidro.ts`. A Forja não lê a tela para isso, e a força do desfoque é a do sistema. A transparência (0 a 70%) é só do fundo. Sem suporte, ou com o vidro desligado, a janela inteira fica translúcida, sem desfoque e com menos transparência, para o texto continuar legível.
- **Rota no Atlas:** janela transparente. Só o quadro recebe o mouse; o resto passa para o jogo. Some com clique fora do quadro, Esc, setas, WASD, troca de janela ou 90 s. A tecla de novo fecha.
- **Guia no quadro do que fazer agora:** com "Mostrar no jogo", o quadro ganha a aba Guia, com o passo de agora, Feito, Voltar e Detalhes.
- Jogo minimizado ou atrás de outra janela: o painel some e volta com ele. Jogo fechado: as duas janelas saem da memória em 5 segundos.
- **Árvore:** janela transparente, o clique passa para o jogo. Verde pegar, dourado já tem, vermelho só na sua, azul outras fases do guia, roxo chave, joia ou ascendência. Sem a sua árvore, mostra só a referência e diz isso. Encaixa sozinha ao abrir. O desenho acompanha a árvore do jogo enquanto ela é arrastada (dá para desligar). Mudou o zoom: Encaixar. As setas, − e + são para acertar na mão.
- Com a árvore aberta o programa consulta a posição do mouse e se há botão apertado. Fechada, não consulta nada por causa dela.

**O que fazer agora:** quadro pequeno, em `main/src/overlay/agora.ts` e `renderer/src/app/overlay/agora-jogo.ts`.

- Abre sozinho com o jogo, some quando ele sai da frente ou quando a árvore ou o console do Vaal Temple estão desenhados. O X vale até o jogo fechar; Alt+N mostra ou tira. "Abrir sozinho" desliga de vez.
- A janela tem o tamanho do que está escrito e não pega o teclado. O clique passa para o jogo, menos no cabeçalho e nos botões: para isso, enquanto o quadro está na tela, o programa consulta a posição do mouse. Não tira foto nem lê a tela.
- Passos: `shared/agora.ts`, os mesmos da tela. Avisos: `shared/avisos.ts`, só com o que vem da build aberta e do registro do jogo. Resistência só é conferida com a build da própria pessoa, com equipamento e passivas completos.
- Experiência por diferença de nível e perda por morte: [Experience](https://www.poe2wiki.net/wiki/Experience), wiki da comunidade, lida em 28/12/2026.
- Conferido com jogo simulado e em imagens (`ferramentas/fotos-agora.mjs`). Falta com o jogo aberto.

**Encaixe da árvore:** ao apertar Alt+T ou o botão Encaixar, o programa tira uma foto da janela do jogo, separa os traços finos da cor das ligações e testa zooms de 90% a 600%. Leva cerca de 1 segundo. Só aceita quando pelo menos 62% das ligações à vista têm um traço embaixo; senão avisa e o ajuste fica na mão. Código em `ajudante/crates/visao/src/encaixe.rs`; `cargo run --release -p visao --example encaixa <imagem.png>` mostra o resultado.

**Conferido no jogo real (24/12/2026, 2560x1440, inglês):** painel, leitura de uma arma e das skills. **Conferido só em imagens gravadas dele:** encaixe da árvore e ficha. **Falta:** encaixe novo com o jogo aberto e a leitura da tela do mercado.
