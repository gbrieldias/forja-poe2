# De onde vem o personagem

A Forja monta o seu personagem sem outro programa: o registro que o jogo grava dá classe, ascendência, nível e passivas; peças e habilidades entram por Ctrl+C no jogo e Ctrl+V na Forja; os suportes se escolhem numa lista com imagens. O Path of Building continua sendo quem faz as contas, mas o motor dele vem dentro da Forja: não é preciso instalar nada.

Esse é o primeiro dos dois caminhos da tela de boas-vindas. O segundo, **Importar uma build pronta**, traz tudo de uma vez por um link ou código: poe.ninja, Path of Building, Maxroll, Mobalytics, pobb.in, pastebin e poe2db. De um guia do Maxroll ou do Mobalytics vêm as peças do autor, na fase escolhida, e o que não deu para trazer aparece numa lista no Resumo.

**Minha build** é o personagem de verdade, ou a build pronta que a pessoa escolheu usar. **Build de referência** é um guia opcional, ao lado, e nunca muda o personagem.

## O que o Client.txt conta

Conferido em 25/12/2026 num registro real, em inglês, e com registros inventados nos testes.

| Dado | Situação | Observação |
|---|---|---|
| Nome | disponível diretamente | na linha de subida de nível |
| Classe | disponível diretamente | na mesma linha; depois da ascendência, o jogo grava a ascendência, e dela sai a classe |
| Ascendência | disponível diretamente | na próxima subida de nível, ou pelas passivas dela |
| Nível | disponível diretamente | a linha também aparece para quem está no grupo; por isso a pessoa escolhe o personagem |
| Liga | indisponível | o registro não diz; escolha no alto dos preços |
| Área atual | disponível diretamente | a Forja usa só para saber quando uma partida começa |
| Passivas | reconstruível pelo histórico | cada ponto marcado e desmarcado tem linha. Num personagem real, 123 de 123 iguais às do Path of Building |
| Passivas de ascendência | reconstruível pelo histórico | mesma linha das outras |
| Passivas do Atlas | reconhecidas e separadas | usam a mesma linha, com outro identificador; não entram na conta da build |
| Atributo escolhido nos pontos de +5 | necessita complementação | o registro diz o ponto, não se foi Força, Destreza ou Inteligência |
| Passivas com escolha | necessita complementação | não diz a opção |
| Pontos só de um conjunto de armas | necessita complementação | não diz de qual conjunto |
| Bônus de missão (vida, resistência, Spirit) | necessita complementação | não há linha; a Forja sugere pelo nível e a pessoa confere |
| Equipamentos | indisponível | por Ctrl+C e Ctrl+V |
| Habilidades | indisponível | por Ctrl+C na gema, ou pelo nome |
| Support Gems | indisponível | a cópia da gema também não diz os suportes ligados; escolha na lista |
| Refazer a árvore inteira de uma vez | ainda não validada | não há exemplo no registro usado |

Limites do próprio jogo:

- A linha da passiva é gravada **no clique**, antes de confirmar. Quem desiste deixa pontos que não tem. A Forja mostra os que não ligam na árvore, deixa fora da conta e oferece descartar.
- Registro apagado, ou personagem começado em outro PC: faltam as passivas antigas. A Forja compara com o nível, diz quantas faltam, e elas se marcam na árvore.
- O arquivo também tem o bate-papo. Só as linhas do próprio jogo são reconhecidas, e nada do arquivo é copiado para a Forja.

## Caminhos comparados

| Caminho | Sem outro programa | Personagem | Peças | Passivas | Habilidades e suportes | Situação |
|---|---|---|---|---|---|---|
| Registro do jogo, Ctrl+C e escolha | sim | completo | completas, uma a uma | completas quando o registro tem a história; senão, parciais | completas, à mão | **o caminho da Forja** |
| Path of Building | não | completo | completas | completas | completas | aceito; oferecido no começo só se o registro não for achado |
| Link do poe.ninja | sim, se o personagem estiver lá | completo | completas | completas | completas | aceito |
| Conta da GGG (OAuth) | sim | completo | completas | completas | completas | indisponível: a GGG não registra programas novos agora ([API_GGG.md](API_GGG.md)) |
| Arquivo `.build` do jogo | sim | só ascendência | sem os atributos | do plano | do plano | não serve: é um plano, não o personagem |
| Leitura da tela | sim | parcial | uma por tecla | estimada | parcial | fica como ajuda no jogo; leitura duvidosa não entra na build |
| Memória, tráfego, sessão do site | — | — | — | — | — | proibido, fora do programa |

Projetos consultados: [Guia do Exilado](https://github.com/zahduk/guia-do-exilado) (nível e área pelo registro; build por código), [poe2-gear-advisor](https://github.com/alsamasu/poe2-gear-advisor) (registro, cópia e motor próprio: o mais parecido), [poe2-armory](https://github.com/Blitzritze/poe2-armory) (árvore pelo registro), [POE2-AutoBuild](https://github.com/Sinoffate/POE2-AutoBuild), [exiled](https://github.com/delehner/exiled) (captura guiada por espaço), [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2), [Sidekick](https://github.com/Sidekick-Poe/Sidekick) e [exile-leveling](https://github.com/HeartofPhos/exile-leveling). Serviram de estudo; o código da Forja para isso é próprio.

## Por dentro

- `main/src/client-log/historia.ts` lê o arquivo do começo ao fim e devolve, por personagem, nível, classe e pontos marcados. Não guarda o texto.
- `main/src/builds/personagem.ts` cuida do modelo próprio (`Personagem`, em `shared/tipos.ts`): cada dado leva a origem dele.
- `main/src/pob/build-nova.ts` escreve a build que o motor abre a partir do modelo.
- `shared/completude.ts` diz o que está completo, parcial, pendente ou precisa conferir, e o efeito disso. Sem porcentagem inventada.
- Cada mudança entra no histórico e se desfaz. Analisar um item nunca troca o que está vestido.

Com o jogo na frente, nível e passivas novas entram sozinhos (desliga em Ajustes). Peça nova entra copiando de novo.

## O que foi testado

- 40 personagens de todas as classes refeitos no modelo próprio e comparados com o Path of Building: 40 iguais (`ferramentas/personagem.mjs`).
- Cinco deles, 120 peças, registrados uma a uma a partir do texto.
- O assistente inteiro no programa de verdade, com um registro inventado, em 1100x640 e 2560x1440 (`ferramentas/assistente.mjs`).
- **Falta:** copiar gemas no jogo nos dois modos de cópia, uma árvore refeita inteira e o registro com o jogo em outros idiomas.
