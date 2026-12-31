# Privacidade

A Forja não tem conta, servidor, anúncio nem telemetria. Nada do que você faz é enviado a quem a desenvolve.

## O que fica no seu PC

| O quê | Onde |
|---|---|
| O seu personagem: nome, classe, nível, passivas, peças e habilidades | `forja.json` |
| Builds, ajustes, histórico de comparações, filtros de cada build | `forja.json` |
| Pesquisas de preço que você mandou acompanhar: nome, endereço, preço máximo e um código de cada anúncio já visto | `forja.json` |
| Guias que você importou como referência | `referencias` |
| Paradas da Rota, pontos do Atlas e da Genesis Tree marcados à mão, tabuleiro do Vaal Temple e regras de mapa baixadas | `mapas` |
| Cotações das moedas | `moedas.json` |
| Imagens do jogo já baixadas, até 120 MB | `imagens` |
| Ícones de habilidade que você confirmou | `icones-aprendidos.json` |
| Entrada no site oficial (cookies da janela do mercado), por até 90 dias desde a última vez que você usou | `navegador` |
| Quando o programa abriu, fechou, e o que deu errado: últimas 200 linhas, sem o caminho da sua pasta pessoal | `forja.log`, `ajudante.log` |
| Arquivo da versão nova, enquanto ela é instalada | `atualizacao` |

Ao lado de um arquivo pode haver uma cópia `.bak`, da gravação anterior, ou `.estragado`, de quando ele não pôde ser lido.

Personagens, builds, ajustes, histórico e as cópias de segurança ficam em `%APPDATA%\Forja PoE2`. Imagens, trocas de moeda, diário e a entrada no site ficam em `%LOCALAPPDATA%\Forja PoE2`. Vale para a versão portátil e a instalada. Desinstalar não apaga essas pastas; apague à mão se quiser. Até a 0.28.1, a portátil guardava tudo na pasta `usuario`, ao lado do programa: a Forja copia para o lugar novo e não apaga a antiga. Quem quer tudo ao lado do programa cria ali um arquivo vazio chamado `dados-aqui.txt`.

O arquivo de "Exportar personagens" (`.forja`) leva só builds, peças, objetivos e filtros. Não leva ajustes, histórico, entrada no site nem caminho de pasta.

## O que sai do seu PC

| Para onde | O que vai | Quando |
|---|---|---|
| web.poecdn.com (GGG) | a hora pedida, nada seu | ao abrir, de hora em hora com o programa aberto, e ao clicar para atualizar a cotação |
| poe.ninja | o endereço do personagem, se a build veio de lá | ao atualizar a build e, com a atualização automática ligada, quando o jogo vem para a frente, no máximo a cada 10 minutos |
| Mobalytics, Maxroll, pobb.in, pastebin, poe2db | o endereço que você colou | ao importar |
| RePoE e poe2db | o endereço da imagem | quando um item aparece na tela; desliga em Ajustes |
| GitHub, repositório do Path of Building | o endereço das imagens da árvore | na primeira vez que a árvore passiva abre; desliga em Ajustes |
| GitHub, repositório da Forja | o endereço da lista de preços, que diz a liga | ao ver preços de únicos, no máximo a cada meia hora por lista, e ao apertar Atualizar |
| GitHub, repositório da Forja | o endereço dos arquivos de regras de mapa | 15 segundos depois de abrir e a cada 6 horas |
| GitHub | nada além do pedido da versão mais nova e, se você mandar atualizar, do arquivo | ao abrir e a cada 10 minutos; desliga em Ajustes |
| pathofexile.com, pathofexile2.com, Steam | a pesquisa que você mandou fazer e o que você fizer na janela do mercado | quando você clica para pesquisar ou entra na conta |

Esses sites veem o seu endereço de internet, como em qualquer visita. A página do mercado pode carregar partes de outros endereços, como as fontes do Google e a verificação da Cloudflare: isso é do site, não da Forja.

## Tela, área de transferência e teclado

- **Foto da janela do jogo:** uma por tecla apertada, lida na memória do PC e descartada. Não vai para o disco nem para a internet.
- **Área de transferência:** lida quando você aperta uma tecla da Forja, clica num botão que usa o que foi copiado, cola numa tela dela ou aperta Ctrl+C na página de anúncios. Com "Comparar sozinho quando eu copiar um item no jogo" ligado, que é o padrão, um Ctrl+C seu com o jogo na frente é lido uma vez. Fora do jogo, nada é lido sozinho. Desliga em Painéis no jogo.
- **Teclado:** com o jogo na frente, um processo à parte compara as teclas com a lista de atalhos. Não guarda nem repassa nada. Dá para desligar.
- **Quem vende:** o nome não é guardado nem mostrado. Vira um código que só serve para não contar o mesmo vendedor duas vezes. A lista de anúncios fica na memória e some ao fechar.
- **Registro do jogo (Client.txt):** só é lido depois que você pede, em "Conectar meu personagem" ou em Ajustes. O arquivo tem também o bate-papo. A Forja procura nele as linhas do próprio jogo: nível, passivas, entrada na partida, áreas e mapas abertos, mortes e AFK. A conversa é pulada, e nada do arquivo é copiado, alterado ou enviado. Com a leitura ligada, ela acompanha o arquivo enquanto o jogo está na frente. Ficam guardados só o nome, a classe, o nível e as passivas do personagem que você escolher. Os tempos dos mapas e os pontos do Atlas são refeitos a cada leitura, sem cópia; só as paradas da Rota que você marcar à mão ficam gravadas. Desliga em Ajustes.
- **Ir para o hideout (F5):** escreve `/hideout` no bate-papo do jogo, um comando por tecla. Para colar, usa a área de transferência por meio segundo e devolve o texto ou a imagem que estava lá. Outros tipos de cópia, como arquivos, não voltam. Senha copiada de um gerenciador que a marca como secreta também não: devolvida, ela perderia a marca e entraria no histórico do Windows.
- **Página do mercado:** cada clique seu em Pesquisar abre a pesquisa numa janela que fica fora da vista e lê a lista de anúncios uma vez, direto da página, sem passar pela área de transferência. Numa pesquisa por pontos, a Forja clica antes na coluna "Sum", até duas vezes, para as melhores virem primeiro. "Trazer mais" rola a página uma vez e lê de novo. A janela aparece quando o site pede para entrar na conta ou confirmar que você é uma pessoa. Para ver o site e trazer a lista você mesmo, desligue "Trazer os anúncios sem abrir a janela do site" em Ajustes.

## Senha

É digitada no site oficial. A Forja não a vê nem guarda. "Sair do site e apagar os dados dele", em Ajustes, apaga a entrada.

## Apagar tudo

Feche o programa e apague `%APPDATA%\Forja PoE2`, `%LOCALAPPDATA%\Forja PoE2` e, se existir, a pasta `usuario` ao lado do programa.
