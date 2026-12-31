# Segurança

O que o programa guarda e envia está em [PRIVACY.md](PRIVACY.md).

## Relatar uma falha

Não abra uma issue pública. Use "Report a vulnerability", na aba Security do repositório. Conte a versão, o que fazer para acontecer e o que dá para alcançar com ela. Não envie senha, cookie nem a pasta de dados da Forja (`%APPDATA%\Forja PoE2` ou `usuario`). Só a versão mais nova recebe correção.

## Como o programa se protege

- Telas sem Node, isoladas, com sandbox e CSP. Não navegam nem abrem janelas. Só falam por um canal, e cada pedido é conferido campo a campo.
- Internet só em lista fixa: poe.ninja, web.poecdn.com, pobb.in, pastebin, poe2db, Maxroll, GitHub (versão nova, regras de mapa, imagens da árvore e os servidores de onde ele entrega os arquivos) e, para as imagens, RePoE e poe2db. Só o endereço pedido é enviado. O Mobalytics abre numa janela própria e temporária, sem acesso ao programa. Links para o navegador também têm lista.
- **Janela do mercado oficial:** navegador isolado, sem acesso ao programa. Só abre pathofexile.com, pathofexile2.com, a entrada pela Steam e a verificação do próprio site. Cada clique da pessoa em Pesquisar vale por uma pesquisa e uma leitura da lista, feita direto na página. O que a Forja faz nela além de ler: até dois cliques na coluna "Sum", numa pesquisa por pontos, e uma rolagem por clique em "Trazer mais". Não compra, não fala com vendedor, não passa por verificação e não vê a senha: quando o site pede algo, a janela aparece e quem responde é a pessoa. Nada acontece sem o clique ou a tecla. A entrada fica guardada numa pasta só dela, por até 90 dias desde o último uso, para você não ter que entrar toda vez; "Sair do site e apagar os dados dele", em Ajustes, apaga tudo.
- **Entrar na conta** abre o site oficial na mesma janela. O navegador se apresenta como é: a verificação da Cloudflare é resolvida por ela ou pela pessoa.
- **Diário:** `forja.log` guarda as últimas 200 linhas de quando o programa abriu, fechou e do que deu errado; `ajudante.log`, os erros do cálculo. O caminho da pasta pessoal, que traz o nome da pessoa no Windows, vira `~`. Não saem do PC.
- **Atualização:** só do GitHub do projeto, e só com o seu clique. O arquivo é conferido pelo tamanho e pelo SHA-256 informado pelo GitHub; sem isso, é recusado. Isso protege contra arquivo trocado ou cortado no caminho, não contra alguém que tome a conta do projeto, porque não há assinatura digital. Quem mantém o projeto deve usar verificação em duas etapas no GitHub e proteger a branch principal.
- **Código de build** é dado, não programa: passa por limite de 4 MB, leitura com tempo previsível e só então chega ao Path of Building, que roda num processo à parte. O Lua dele não é uma caixa fechada: os arquivos dele vêm com a Forja, e nenhum texto de build vira código.
- **Ferramentas de desenvolvedor** ficam fora do programa montado. Quem já controla o PC da pessoa pode abrir a Forja em modo de depuração, como qualquer programa Electron; isso não dá a um site acesso a nada.
- Sem telemetria, sem senha, sem conta. Nada seu é enviado; importar um link só baixa a página dele.
- Foto da janela do jogo só ao apertar a tecla, lida na memória do PC e descartada. Não vai para o disco.
- Client.txt: só depois que você pede. São usadas as linhas do jogo de nível, passivas e entrada na partida; o bate-papo é ignorado e não é guardado. O arquivo nunca é alterado.
- Foto só da janela do jogo, uma por toque: F8, Alt+T, o botão Encaixar e as teclas de item quando não há cópia nova. Fica na memória e some depois da leitura.
- Atalhos: com o jogo na frente, um processo à parte usa o filtro de teclado do Windows (WH_KEYBOARD_LL) para que a combinação da Forja não chegue ao jogo. Ele roda fora do jogo, compara cada toque com a lista de atalhos e não guarda nem repassa outra tecla. Sai do ar quando o jogo perde a frente, e dá para desligar. Um antivírus pode estranhar esse tipo de filtro; sem ele, os atalhos continuam, mas a tecla chega também ao jogo.
- Não pede administrador. Não lê a memória do jogo, não injeta nada, não joga por você. Com "copiar por mim" ligado, envia um Ctrl+C por tecla apertada. A tecla do hideout escreve um comando no bate-papo, `/hideout`: Enter, colar, Enter. É uma ação no servidor por tecla, o limite que a GGG dá, e para no meio se o jogo perder o teclado.
- O programa não tem assinatura digital, então o Windows pode avisar na primeira vez.
- A Forja não é aprovada pela GGG. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
