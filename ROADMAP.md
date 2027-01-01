# O que falta

O que já foi feito está em [CHANGELOG.md](CHANGELOG.md).

## A conferir

- [ ] Aba Mercado com o site de verdade e a conta conectada: a lista inteira lida, a ordem por "Sum" e o texto de runas, encantamentos e corrupção igual ao que o Path of Building recebe. As contas já foram comparadas com o original.
- [ ] Personagem refeito no modelo da Forja: 38 de 40 iguais com o Path of Building 0.28.1 (eram 40 com o 0.27.0). b14 perde 1 de força, b03 fica 0,6% abaixo. Achar a causa.
- [ ] Vidro fosco dos painéis por cima do jogo de verdade, e o efeito no FPS nos três níveis. Até aqui foi visto sobre fundos de teste.
- [ ] Vidro no Windows 10 e no 11 anterior ao 22H2. Só o modo sem desfoque foi simulado.
- [ ] Tempo por mapa, Atlas, Rota e Alt+M com o registro de uma partida de verdade.
- [ ] Vaal Temple com o console aberto: se as casas sugeridas acendem em verde, a energia do Generator, os números por cima dele no Windows e a leitura em monitor de proporção diferente de 16:9.
- [ ] Atlas das ligas: conferir no jogo o que abre cada ponto preso, e achar os nomes em português dos pontos de liga.
- [ ] Navegação do Atlas com o jogo aberto na 1.0.1: mapas, estados, linhas e a rota em cima dos mapas certos. Os botões do quadro por cima do jogo, o encaixe das leituras e a seta da beirada também. Faltam capturas em ultrawide, 1366x768, HDR, cliente em português, e com Ritual, Breach, Abyss, Vaal Beacon, Irradiated e Essence.
- [ ] Aba Guia do quadro no jogo, durante um mapa.
- [ ] Atualizar pelo GitHub a versão instalada. A portátil já foi conferida.
- [ ] Trazer a lista de anúncios do site de verdade ("Trazer para a Forja") e conferir se todos são lidos. Até aqui o formato só foi testado com exemplos.
- [ ] Comparar o valor estimado com vendas de verdade.
- [ ] Quadro "O que a Forja sabe do jogo agora" durante uma partida: troca de personagem, campanha e hideout.
- [ ] Entrar na conta na janela do mercado e pesquisar.
- [ ] Com o jogo aberto: F5 para o hideout; copiar gemas nos dois modos de cópia; nível e passivas entrando sozinhos depois de jogar; refazer a árvore inteira e ver o que o registro grava.
- [ ] Entrar no mercado, fechar a Forja e conferir depois de alguns dias se continua logado.
- [ ] Com o jogo aberto: mexer nos campos e listas do Alt+B, Ctrl+D com o personagem parado, F8 com a Rage pela metade, filtros do painel ao voltar do site, nome inteiro do item mágico, árvore acompanhando o arrasto.
- [ ] Comparar o DPS com o jogo em mais builds: hoje foi uma.
- [ ] Ambush contra o jogo: o número da habilidade dentro e fora do Stealth, com a Darkness anotada.
- [ ] Correções da 0.23.0 nos painéis, com o jogo aberto.
- [ ] Alt+C e Ctrl+Shift+C numa Waystone com o jogo aberto.
- [ ] Buscar melhorias sem janela, no site oficial com a conta aberta: se os anúncios vêm e se "Sum" ordena. Até aqui foi com uma página de teste.
- [ ] Melhorar uma peça com anúncios de verdade: quanto o ganho previsto pela pesquisa fica do ganho da peça trazida. Até aqui foi com mercado simulado.

## Depois

- [ ] Assinar o programa: sem isso o Windows avisa ao instalar, e a atualização se apoia só no GitHub e no SHA-256.
- [ ] Ferramentas de montagem (só de quem desenvolve): `npm audit` aponta avisos no tar que vem com elas. Não vão no programa. Atualizar com calma, com `npm run dist` conferido.
- [ ] Melhorar uma peça: a análise de todas as peças leva cerca de 100 segundos num personagem completo. Dividir entre os dois motores.
- [ ] Conselheiro: runas e jewels dentro dos conjuntos, e lembrar "Não trocar" ao fechar.
- [ ] Conselheiro: avisar quando um atributo está a pouco de um salto. Hoje a curva só aparece nos detalhes técnicos.
- [ ] Preços por cima das recompensas do Ritual e da aba de moedas, por foto: faltam prints das duas telas.
- [ ] Avisar quando o jogo foi aberto como administrador: os atalhos não chegam à Forja, e hoje ela não diz por quê.
- [ ] Guia da campanha que anda sozinho pela área, em cima do ato que a Forja já sabe. Precisa de um roteiro próprio, conferido na 1.0.
- [ ] Monitor ultrawide: o jogo desenha os painéis no 16:9 do meio; pôr os painéis da Forja ao lado deles.
- [ ] Um só leitor do registro do jogo: hoje nível, mapas e personagem abrem o arquivo cada um por si.
- [ ] Impale (Infiltrator, Weapon Mastery: Malice e gemas): o Path of Building ainda não calcula. É a maior falta do Shadow.
- [ ] Master at Arms: dano que vem da arma arremessada.
- [ ] Registro do jogo com o cliente em outros idiomas: mortes, AFK e a fala do Gateway só são lidos em inglês e português.
- [ ] Vaal Temple: nomes das salas em português.
- [ ] Runas e unção na comparação: como veio, como as minhas, ou sem.
- [ ] Comparar joias da árvore e patuás.
- [ ] Matriz com uma build de armadilha.
- [ ] Habilidades dadas por item ou ascendência na leitura do F8.
- [ ] Leitura da tela do mercado do jogo conferida com o jogo aberto.
- [ ] Memória com o motor carregado abaixo de 350 MB; hoje são 436 MB.
- [ ] Medir o efeito no FPS, no Windows 10, com vários monitores e em PC fraco.
- [ ] Conferir a raridade de item copiado com o jogo em chinês tradicional: falta uma cópia real.
- [ ] Instalar e desinstalar pelo instalador num PC limpo.
- [ ] Testes do motor com modificadores escritos à mão e com o terceiro anel; tirar funções que ninguém mais chama.
- [ ] Assinatura digital.
- [ ] Interface em inglês.

## Depende da Grinding Gear Games

- [ ] Importar o personagem pela conta: o registro de programas novos está suspenso ([docs/API_GGG.md](docs/API_GGG.md)).
- [ ] Buscar anúncios sem nenhum clique, e avisar na hora de um anúncio novo: não há endereço aberto para isso ([docs/API_GGG.md](docs/API_GGG.md)).
