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

## O que conferir

| Mexeu em | Rode |
|---|---|
| qualquer coisa | `npm run tipos`, `npm test` |
| `ajudante/crates/motor` | `cargo test --release -p motor`, `npm test -- motor`, `node ferramentas/matriz.mjs 8` |
| telas | `node ferramentas/tamanhos.mjs <pasta>` e olhar as imagens |
| o que uma tela faz | `node ferramentas/percorre.mjs <pasta> <build.xml> <item.txt>` |
| dependência | `npm run licencas`, `npm audit` |

As convenções completas estão em [CLAUDE.md](CLAUDE.md).
