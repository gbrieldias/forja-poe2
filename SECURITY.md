# Segurança

O que o programa guarda e envia está em [PRIVACY.md](PRIVACY.md).

## Relatar uma falha

Não abra uma issue pública. Use "Report a vulnerability", na aba Security do repositório. Conte a versão, o que fazer para acontecer e o que dá para alcançar com ela. Não envie senha, cookie nem a pasta `usuario`. Só a versão mais nova recebe correção.

## Como o programa se protege

- Telas sem Node, isoladas, com sandbox e CSP. Não navegam nem abrem janelas. Só falam por um canal, e cada pedido é conferido campo a campo.
- Internet só em lista fixa: poe.ninja, pobb.in, pastebin, poe2db, Maxroll e, para as imagens, RePoE e a pasta de imagens do poe2db (só o endereço da imagem é enviado; desliga em Ajustes). O Mobalytics abre numa janela própria e temporária, sem acesso ao programa. Links para o navegador também têm lista.
- **Janela do mercado oficial:** navegador isolado, sem acesso ao programa. Só abre pathofexile.com, pathofexile2.com, a entrada pela Steam e a verificação do próprio site. A Forja abre a busca e espera: não clica em nada, não compra, não passa por verificação e não vê a senha. O botão "Trazer para a Forja" fica fora da página e só funciona na de anúncios: um clique usa o Selecionar tudo e o Copiar do próprio navegador e lê a área de transferência uma vez. Ctrl+C na página faz o mesmo. Nada acontece sem o clique ou a tecla. A entrada fica guardada numa pasta só dela, por até 90 dias, para você não ter que entrar toda vez; "Sair do site e apagar os dados dele", em Ajustes, apaga tudo.
- **Entrar na conta** abre o site oficial na mesma janela. O navegador se apresenta como é: a verificação da Cloudflare é resolvida por ela ou pela pessoa.
- **Diário:** `usuario/forja.log` guarda as últimas 200 linhas de quando o programa abriu, fechou e por quê. Nada do jogo, da build nem da pessoa, e não sai do PC.
- **Atualização:** só do GitHub do projeto, e só com o seu clique. O arquivo é conferido pelo tamanho e pelo SHA-256 informado pelo GitHub; sem isso, é recusado. Isso protege contra arquivo trocado ou cortado no caminho, não contra alguém que tome a conta do projeto, porque não há assinatura digital.
- Sem telemetria, sem senha, sem conta. Nada seu é enviado; importar um link só baixa a página dele.
- Foto da janela do jogo só ao apertar a tecla, lida na memória do PC e descartada. Não vai para o disco.
- Client.txt: só depois que você pede. São usadas as linhas do jogo de nível, passivas e entrada na partida; o bate-papo é ignorado e não é guardado. O arquivo nunca é alterado.
- Foto só da janela do jogo, uma por toque: F8, Alt+T, o botão Encaixar e as teclas de item quando não há cópia nova. Fica na memória e some depois da leitura.
- Atalhos: com o jogo na frente, um processo à parte usa o filtro de teclado do Windows (WH_KEYBOARD_LL) para que a combinação da Forja não chegue ao jogo. Ele roda fora do jogo, compara cada toque com a lista de atalhos e não guarda nem repassa outra tecla. Sai do ar quando o jogo perde a frente, e dá para desligar. Um antivírus pode estranhar esse tipo de filtro; sem ele, os atalhos continuam, mas a tecla chega também ao jogo.
- Não pede administrador. Não lê a memória do jogo, não injeta nada, não joga por você. Com "copiar por mim" ligado, envia um Ctrl+C por tecla apertada. A tecla do hideout escreve um comando no bate-papo, `/hideout`: Enter, colar, Enter. É uma ação no servidor por tecla, o limite que a GGG dá, e para no meio se o jogo perder o teclado.
- O programa não tem assinatura digital, então o Windows pode avisar na primeira vez.
- A Forja não é aprovada pela GGG. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
