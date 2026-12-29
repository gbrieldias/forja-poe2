# Privacidade

A Forja não tem conta, servidor, anúncio nem telemetria. Nada do que você faz é enviado a quem a desenvolve.

## O que fica no seu PC

| O quê | Onde |
|---|---|
| O seu personagem: nome, classe, nível, passivas, peças e habilidades | `forja.json` |
| Builds, ajustes, histórico de comparações, filtros de cada build | `forja.json` |
| Pesquisas de preço que você mandou acompanhar: nome, endereço, preço máximo e um código de cada anúncio já visto | `forja.json` |
| Imagens do jogo já baixadas, até 120 MB | `imagens` |
| Entrada no site oficial (cookies da janela do mercado), por até 90 dias depois que você entra | `navegador` |
| Quando o programa abriu, fechou e por quê, últimas 200 linhas | `forja.log` |

Na versão portátil, tudo fica na pasta `usuario`. Na instalada, em `%APPDATA%\Forja PoE2`. Desinstalar não apaga essa pasta; apague à mão se quiser.

## O que sai do seu PC

| Para onde | O que vai | Quando |
|---|---|---|
| web.poecdn.com (GGG) | a hora pedida, nada seu | ao apertar Atualizar agora em Currency |
| poe.ninja | nome da liga; o endereço do personagem, se a build veio de lá | ao abrir preços e ao atualizar a build |
| Mobalytics, Maxroll, pobb.in, pastebin, poe2db | o endereço que você colou | ao importar |
| RePoE e poe2db | o endereço da imagem | quando um item aparece na tela; desliga em Ajustes |
| GitHub, repositório do Path of Building | o endereço das imagens da árvore | na primeira vez que a árvore passiva abre; desliga em Ajustes |
| GitHub | nada além do pedido da versão mais nova e, se você mandar atualizar, do arquivo | ao abrir e a cada 10 minutos; desliga em Ajustes |
| pathofexile.com, pathofexile2.com, Steam | o que você fizer na janela do mercado | quando você abre a pesquisa ou entra na conta |

Esses sites veem o seu endereço de internet, como em qualquer visita. Não há outra conexão.

## Tela, área de transferência e teclado

- **Foto da janela do jogo:** uma por tecla apertada, lida na memória do PC e descartada. Não vai para o disco nem para a internet.
- **Área de transferência:** lida quando você aperta uma tecla da Forja, clica em "Usar o que copiei" ou "Já copiei", ou, na janela do mercado, clica em "Trazer para a Forja" ou aperta Ctrl+C na página de anúncios.
- **Teclado:** com o jogo na frente, um processo à parte compara as teclas com a lista de atalhos. Não guarda nem repassa nada. Dá para desligar.
- **Quem vende:** o nome não é guardado nem mostrado. Vira um código que só serve para não contar o mesmo vendedor duas vezes. A lista de anúncios fica na memória e some ao fechar.
- **Registro do jogo (Client.txt):** só é lido depois que você pede, em "Conectar meu personagem" ou em Ajustes. O arquivo tem também o bate-papo. A Forja procura nele as linhas do próprio jogo: nível, passivas, entrada na partida, áreas e mapas abertos, mortes e AFK. A conversa é pulada, e nada do arquivo é copiado, alterado ou enviado. Ficam guardados só o nome, a classe, o nível e as passivas do personagem que você escolher. Os tempos dos mapas e os pontos do Atlas são refeitos a cada leitura, sem cópia; só as paradas da Rota que você marcar à mão ficam gravadas. Desliga em Ajustes.
- **Ir para o hideout (F5):** escreve `/hideout` no bate-papo do jogo, um comando por tecla. Para colar, usa a área de transferência por meio segundo e devolve o que estava lá.
- **Página do mercado:** a Forja só recebe o texto dela quando você clica em "Trazer para a Forja" ou aperta Ctrl+C, na página de anúncios, uma vez por clique. O texto passa pela área de transferência e fica lá, como em qualquer cópia.

## Senha

É digitada no site oficial. A Forja não a vê nem guarda. "Sair do site e apagar os dados dele", em Ajustes, apaga a entrada.

## Apagar tudo

Feche o programa e apague a pasta `usuario` ou `%APPDATA%\Forja PoE2`.
