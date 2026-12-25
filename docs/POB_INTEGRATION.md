# Path of Building

O motor vem dentro da Forja. Ninguém precisa instalar o Path of Building: o personagem pode vir do registro do jogo (PERSONAGEM.md). Quem usa o programa pode trazer a build dele pelo arquivo ou pelo código.

Versão 0.27.0, árvore 1_0, sem modificação, em `dados/pob`. A versão aparece na tela junto do dano.

- Roda em processo separado, que carrega uma vez e mantém a build aberta. Comparar uma peça não reabre nada.
- `Motor` guarda o que está aberto (build, peças, skills, combate) e manda só o que mudou. Respostas repetidas saem de um cache de 80.
- Cada pedido tem prazo. Estourou, o processo é encerrado e o próximo pedido liga outro. Cair não derruba o programa: há teste para isso.
- Simular troca a peça só dentro da conta. "Usar na minha build" é o único caminho que muda a build, e dá para desfazer.
- A pasta das builds é achada sozinha, ou escolhida em Ajustes. A lista mostra ascendência, nível e data. Só leitura: a Forja não escreve lá.
- Arquivo mais novo que a build daqui: aviso, com Atualizar agora e Ignorar. Vale também para o que mudou com a Forja fechada.
- Build de fora é dado: o XML é lido com limite de tamanho e nunca executado. Código de Path of Exile 1 é recusado.
- Guia do Maxroll e do Mobalytics: a operação `montar` escreve a fase como uma build do Path of Building. O Maxroll traz base, valores, runas, nível das gemas, joias e atributos; o Mobalytics, menos: níveis e valores que faltam são estimados e avisados. A fase do Maxroll só é montada quando alguém pede. O que não é reconhecido vira aviso, nunca some calado. Conferido com 8 guias públicos do Maxroll, 63 fases.
- Passiva que não se liga à árvore de agora fica de fora, com aviso: acontece com guia de versão anterior do jogo.

O que não é do Path of Building: cotações (poe.ninja), o nome do veredito (régua em Ajustes) e a ordem de "O que fazer primeiro" (regra da Forja, em `shared/diferencas.ts`).
