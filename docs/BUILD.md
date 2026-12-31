# Montar o programa

Só no Windows de 64 bits.

## Precisa ter

| | Versão | Para quê |
|---|---|---|
| [Node.js](https://nodejs.org) | 24 | programa e telas |
| [Rust](https://rustup.rs) | estável, alvo `x86_64-pc-windows-msvc` | processo auxiliar |
| Visual Studio Build Tools | "Desenvolvimento para desktop com C++" | ligador do Rust e o LuaJIT |

O resto vem no `npm ci` e no `cargo`. Não precisa de chave, conta nem arquivo `.env`: o programa não usa nenhuma credencial.

## Do código ao programa aberto

```powershell
npm ci
npm run build:ajudante
npm run app
```

`build:ajudante` compila o Rust. Na primeira vez leva alguns minutos. Use esse comando, e não `cargo build`: ele tira do programa os caminhos das pastas de quem compilou.

## Pacotes

```powershell
npm run dist
```

Em `entrega/`:

| Arquivo | O que é |
|---|---|
| `ForjaPoE2-<versão>-instalador.exe` | instalador x64, sem administrador |
| `ForjaPoE2-<versão>-portatil.zip` | versão portátil x64 |
| `ForjaPoE2-<versão>-SHA256.txt` | checksums dos dois |

Para conferir um arquivo baixado:

```powershell
Get-FileHash .\ForjaPoE2-0.4.0-portatil.zip -Algorithm SHA256
```

O empacotador recusa o pacote se houver imagem do jogo dentro, e se a pasta portátil daquela versão já tiver builds salvas. Não há assinatura digital.

## Lançar uma versão

1. Versão nova em `package.json`, seguindo [SemVer](https://semver.org/lang/pt-BR/). Mudança em `CHANGELOG.md` e notas em `docs/lancamentos/<versão>.md`, no formato de `MODELO.md` (veja [CONTRIBUTING.md](../CONTRIBUTING.md)). Sem elas, `npm run build` para e diz o que falta. As mesmas notas são o texto do lançamento e a tela "O que há de novo?".
2. Tudo de [TESTING.md](TESTING.md), e o programa empacotado aberto numa pasta limpa.
3. No GitHub, **Actions > Preparar lançamento**, com a versão digitada. Cria um **rascunho** com os pacotes. Nada é publicado até alguém abrir o rascunho e publicar.

| Workflow | Quando roda | Permissão |
|---|---|---|
| `ci.yml` | mudança na `main`, pull request | leitura |
| `build.yml` | à mão | leitura; os pacotes ficam na execução por 14 dias |
| `release.yml` | à mão | escrita só no passo que cria o rascunho |

### Atualização do programa

O programa instalado procura a versão mais nova em `releases/latest` do repositório escrito em `repository`, no `package.json`. Sem esse campo, nada é consultado. Quem faz uma cópia do projeto deve trocar pelo próprio endereço antes de montar o pacote.

- Os arquivos do lançamento precisam terminar em `-instalador.exe` e `-portatil.zip`, como já saem. Lançamento marcado como prévia não é oferecido.
- O SHA-256 vem do próprio GitHub (`digest`). Sem ele, ou se não bater, o arquivo é apagado e nada muda.
- Portátil: o zip é aberto em `atualizacao`, ao lado do programa, e uma cópia do ajudante (`--troca`) põe os arquivos no lugar depois que a Forja fecha. A `usuario` antiga, se houver, nunca é tocada. Falhou no meio, volta tudo.
- Instalado: roda o instalador novo em silêncio.
- Teste sem o GitHub: `node ferramentas/testa-atualiza.mjs <pasta vazia> <pasta usuario>`.

As ações usadas estão presas a um commit exato, e o Dependabot propõe as atualizações. O CI roda a cada envio; os outros dois, só quando alguém pede.

## Dados do jogo

`dados/` vai pronto no repositório. Para uma versão nova do jogo ou do Path of Building:

- `node ferramentas/gera-dados.mjs`: árvore, gemas e bases, a partir de `dados/pob`.
- `node ferramentas/gera-comercio.mjs`: atributos da busca, a partir do Exiled Exchange 2.
- `node ferramentas/gera-imagens.mjs`: nomes e endereços das imagens.
- `npm run licencas`: textos das licenças do Rust.

`dados/pob` é a cópia do Path of Building sem as imagens: elas ficam fora do repositório e as contas não mudam.
