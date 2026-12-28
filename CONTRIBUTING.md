# Contribuir

Problemas e ideias entram por uma issue. Para código, abra antes uma issue contando o que pretende mudar, se for mais que um conserto pequeno. O projeto usa a licença [MIT](LICENSE): ao enviar código, você concorda em distribuí-lo com ela.

## Preparar

Veja [docs/BUILD.md](docs/BUILD.md). Rode `npm run tipos` e `npm test` antes de enviar.

## Regras que não mudam

- **Toda conta vem do Path of Building.** Não criar fórmula nem peso fixo por build, classe ou habilidade. Exceção: efeito do jogo que ele ainda não calcula, como o Ambush completo. Essa conta usa os números dele, fica descrita em [docs/CALCULATIONS.md](docs/CALCULATIONS.md), tem teste, e a tela diz que é da Forja. Quando ele passar a calcular, a nossa sai.
- **Regras da Grinding Gear Games.** Nada de ler a memória, injetar código, interceptar pacotes, jogar ou comprar pela pessoa. Nada de `/api/trade2` nem outro endereço que a GGG não abriu. Leitura da tela ou da área de transferência só quando a pessoa aperta uma tecla.
- **Nada incerto vira certo.** O que não foi lido ou calculado aparece como não lido.
- **Nada pessoal no repositório:** build, item, conta, personagem, caminho do PC. Os exemplos vêm de `dados/builds.json`.
- **Arte do jogo não entra no repositório** nem no pacote.
- Texto de tela em português do Brasil, simples. "Habilidade", não "skill". Moedas com o nome em inglês.
- Código adaptado de outro projeto: licença compatível, aviso no arquivo e em THIRD_PARTY_NOTICES.md.
- Defeito corrigido vem com um teste que falhava antes.
- **Toda atualização vem com as notas dela.** Elas são a tela "O que há de novo?", que abre para todo mundo depois de atualizar.

## Notas da versão (obrigatórias)

1. A versão do `package.json` já foi lançada? Suba para a próxima. Se ainda não foi, some as suas notas às que já estão no arquivo dela.
2. Copie `docs/lancamentos/MODELO.md` para `docs/lancamentos/<versão>.md` e preencha: uma frase com o principal, e as seções **Novo**, **Melhorado** e **Corrigido**, nessa ordem. Seção vazia sai.
3. Cada item é uma linha: `- **Título.** O que muda para quem usa.` Título de até 60 letras, texto de até 260, sem termo de programação.
   **Tudo em Novo leva o guia de como usar**, logo abaixo do item: de 2 a 7 passos numerados, um por linha (`  1. No jogo, ponha o mouse em cima do item.`), de até 200 letras cada. Diga onde fica, que tecla apertar, o que vai aparecer e o que fazer com isso, com os nomes iguais aos da tela. Confira cada passo no programa antes de escrever. Em Melhorado e Corrigido, o guia entra quando a forma de usar mudou.
4. O que não deu para testar vai em **Ainda não conferido**.
5. Ponha a versão com a data em `CHANGELOG.md`: `## 1.2.3 (dia/mês/ano)`.
6. Rode `node ferramentas/notas.mjs origin/main`. Ele diz o que falta.

Sem isso, os testes do pull request falham, o pacote não é montado e o lançamento não sai. Mudança que quem usa não percebe leva `[sem notas]` na mensagem do commit.

## O que conferir

| Mexeu em | Rode |
|---|---|
| qualquer coisa | `npm run tipos`, `npm test` |
| `ajudante/crates/motor` | `cargo test --release -p motor`, `npm test -- motor`, `node ferramentas/matriz.mjs 8` |
| telas | `node ferramentas/tamanhos.mjs <pasta>` e olhar as imagens |
| o que uma tela faz | `node ferramentas/percorre.mjs <pasta> <build.xml> <item.txt>` |
| dependência | `npm run licencas`, `npm audit` |

As convenções completas estão em [CLAUDE.md](CLAUDE.md).
