# Perguntas e problemas comuns

## Perguntas

**É permitido usar?** A Grinding Gear Games não aprova programas de terceiros, e a Forja não tem aprovação dela. O que ela faz: lê a tela quando você aperta uma tecla, lê o item que você copia com Ctrl+C dentro do jogo e abre o site oficial para você usar. O que ela não faz: ler a memória do jogo, injetar código, jogar ou comprar. A única coisa que escreve no jogo é `/hideout`, quando você aperta F5.

**Posso ser banido por usar?** Não há como garantir que não: quem decide é a GGG. O que a Forja faz é evitar o que as regras proíbem: não lê a memória, não altera o jogo, não joga por você e não chama os endereços internos do site. No preço de um item, a página oficial abre fora da vista, com a sua conta, uma vez a cada clique seu em Pesquisar. Se preferir ver a janela, desligue em Ajustes, Mercado oficial.

**Por que os preços não aparecem antes de eu clicar em Pesquisar?** Porque a GGG não abriu a lista de anúncios para outros programas, e ler o site sem ninguém mandar seria uma consulta automática. Um clique traz os primeiros, e "Trazer mais" traz os seguintes. [API_GGG.md](API_GGG.md) explica.

**A Forja avisa quando aparecer um item barato?** Não sozinha: isso pediria consultar o site sem ninguém mandar. "Acompanhar" guarda a pesquisa, e quando você pesquisa de novo os anúncios novos vêm marcados.

**De onde sai o valor estimado?** Dos anúncios que você trouxe: um preço por vendedor, sem os baixos demais, que costumam ser isca. É o que pedem, e não o que foi pago. A conta está em [CALCULATIONS.md](CALCULATIONS.md).

**Por que vêm primeiro as peças mais baratas, e não as melhores?** É a ordem em que o site abre, e o endereço da busca não deixa pedir outra. Em "Buscar melhorias" a Forja já põe as de mais pontos primeiro. Em "Ver no mercado", clique em "Sum", embaixo de um anúncio, e só então em "Trazer para a Forja".

**Como não perder resistência numa troca?** Em Melhorar uma peça, na linha "Não diminuir as resistências abaixo de". Fogo, frio e raio já vêm marcados em 75%. O caos começa desmarcado: ao marcar, o mínimo é o que você já tem, e dá para mudar.

**Como atualizar?** A versão fica no pé do menu. Quando sai uma nova, ela aparece ali e um clique em Ajustes atualiza.

**A Forja vê a minha senha?** Não. Ela é digitada no site oficial, numa janela separada do programa.

**Preciso ter o Path of Building?** Não. A Forja monta o seu personagem pelo registro do jogo e pelas peças que você copia ([PERSONAGEM.md](PERSONAGEM.md)). Se você usa, dá para trazer a build dele, e a Forja avisa quando ela muda.

**A Forja lê as minhas conversas?** Não. O registro do jogo tem o bate-papo, mas só as linhas do próprio jogo são reconhecidas, e nada do arquivo é guardado ou enviado.

**Por que tenho que copiar as peças?** Porque o registro não diz o que está equipado, e a GGG não registra programas novos para ler o personagem pela conta. É uma vez por peça; depois, só quando trocar.

**Funciona para a minha build?** Os testes passam por 40 personagens públicos de todas as classes: ataque, magia, lacaios, totem, dano contínuo, transformação e sem dano nenhum. Não há build de armadilha entre eles.

**Serve para Path of Exile 1?** Não.

**Tem em inglês?** A interface, não. Os nomes de itens e habilidades podem ficar em inglês.

## Problemas

**O DPS está diferente do jogo.** Confira a Rage e as cargas no Resumo: sem elas o número sai menor. Com a tela de habilidades aberta no jogo, aperte F8 e a Forja procura a Rage que explica o DPS. Veja também se a build está atualizada e se a habilidade escolhida no alto é a mesma.

**A Forja não achou o meu personagem.** O jogo só grava o nome quando ele sobe de nível. Se o arquivo está em outra pasta, escolha em "Meu personagem". Também dá para dizer a classe e o nível à mão.

**Faltam ou sobram passivas.** Faltam quando o registro foi apagado ou você começou em outro PC: marque na árvore. Sobram quando você clicou no jogo e não confirmou: use "Descartar", na parte de passivas.

**O painel não aparece no jogo.** O jogo precisa estar em janela ou tela cheia sem borda. Se o jogo roda como administrador, a Forja também precisa rodar.

**A tecla não faz nada.** Outro programa pode usar a mesma combinação. Troque em Painéis no jogo, que avisa quando há conflito.

**"Não reconheci a base desse item."** Copie o item com Ctrl+C no jogo e tente de novo: a cópia é exata, a foto pode falhar. Se continuar, abra uma issue com o texto copiado.

**Cliquei em "Trazer para a Forja" e nada veio.** Espere a lista terminar de abrir, clique numa parte vazia da página e tente de novo: com o cursor num campo de texto, só o campo é copiado. Se abriu no navegador de sempre, aperte Ctrl+A e Ctrl+C lá e clique em "Já copiei" na Forja. A linha que não foi entendida aparece em "fora da conta".

**O site pede para provar que sou uma pessoa.** Faça você mesmo na janela. A Forja não passa por verificação. Se não abrir, mude em Ajustes para o navegador de sempre.

**Sem preços.** As moedas vêm das trocas que a GGG publica, uma lista por hora; os únicos, do poe.ninja, pelo GitHub. Passe o mouse na hora da cotação para ver a liga, a fonte e o que deu errado. A última lista continua valendo.

**Onde estão os meus personagens?** Em Ajustes, Seus dados, "Abrir a pasta". Para levar a outro PC, use "Exportar personagens" aqui e "Importar personagens" lá.

**A conta parou.** Ela recomeça sozinha; clique em "Calcular de novo". Se repetir com a mesma build, abra uma issue.

**O antivírus reclamou.** O programa não tem assinatura digital e usa um filtro de teclado do Windows para o atalho não chegar ao jogo. Ele se desliga em Painéis no jogo. Confira o SHA-256 do arquivo.

**A Forja continua ligada depois de fechar.** O X guarda o programa perto do relógio. Para sair, use o menu do ícone, ou mude em Ajustes.

**Usa muita memória.** O Path of Building ocupa mais de 300 MB. Em Ajustes dá para desligá-lo depois de alguns minutos parado.
