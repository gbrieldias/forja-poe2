<p align="center"><img src="renderer/public/arte/marca/logo.svg" width="440" alt="Forja"></p>

# Forja PoE2

[English](README.en.md)

A sua build de Path of Exile 2 por cima do jogo, com as contas do Path of Building. Diz quanto uma peça mudaria o seu personagem antes de você comprar, quanto ela vale e o que ainda dá para fazer nela. Serve para qualquer classe e qualquer estilo de jogo.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

> **Estado:** em desenvolvimento, versão 0.34.1. [Baixar](https://github.com/gbrieldias/forja-poe2/releases/latest).

![Resumo da build](docs/imagens/resumo.png)

## O que faz

- **Dois jeitos de começar:** com os seus itens, um a um (classe, ascendência, nível e passivas vêm do registro que o jogo grava no seu PC; peças e habilidades entram com Ctrl+C no jogo e Ctrl+V na Forja), ou importando uma build pronta de uma vez: poe.ninja, Path of Building, Maxroll, Mobalytics, pobb.in, pastebin e poe2db. Se a build muda no Path of Building, a Forja avisa.
- **Guia que você segue:** Mobalytics, Maxroll e as fontes acima, com as fases do autor, ao lado da sua build. Mostra o que falta e em que ordem.
- **Conselheiro:** diga quanto quer gastar e veja até três trocas para fazer agora, com o ganho, o preço e o porquê.
- **Upgrader:** o "Find best" do Path of Building, com as mesmas opções, os mesmos pesos e a mesma ordem, sem instalar nada. Um clique por espaço, e os anúncios aparecem na Forja com o ganho de cada um.
- **Conselhos de troca:** diz qual peça trocar primeiro e o que procurar, mesmo que a melhor não tenha nada da sua. Calcula inteiros os únicos à venda e os anúncios que você trouxer do site.
- **Comparar:** a peça nova ao lado da que está em uso, com cada mudança de dano e defesa.
- **Preço de um item:** com um clique, os anúncios do site oficial viram uma lista na Forja, com valor estimado e a comparação com o que você usa.
- **Currency:** o preço de tudo o que se troca em pilha, direto das trocas publicadas pela GGG.
- **Únicos, em Currency:** o preço de todos os únicos da liga, por grupo, e a pesquisa pelo modificador que você quer, como a passiva do Megalomaniac.
- **Preços:** moedas, runas, essências e gemas pelas trocas que a GGG publica de hora em hora, únicos pelo poe.ninja, e a busca do site oficial já preenchida para qualquer item.
- **No jogo:** painéis e a árvore passiva por cima da tela, com atalhos.
- **O que fazer agora:** um quadro pequeno no canto do jogo diz o próximo passo e avisa quando algo está errado, como resistência baixa ou peça desligada. Dá para tirar no X.
- **Vaal Temple:** abra o console, aperte Alt+V, e a Forja põe o número de cada carta em cima da casa certa. Também lê um print colado.
- **Objetivos:** dano, sobrevivência, resistências, velocidade, raridade de itens e outros, ou o seu, com pesos e mínimos.
- **Resistências protegidas:** fogo, frio e raio não caem abaixo de 75%, e o caos pode ter o próprio mínimo. Vale para as recomendações e para a pesquisa no site.

![Equipamento do personagem montado na Forja](docs/imagens/personagem.png)

| Melhorar equipamento | Comparar |
|---|---|
| ![Lista de melhorias com o ganho e o preço de cada uma](docs/imagens/melhorar.png) | ![Peça em uso ao lado da nova](docs/imagens/comparar.png) |

| Painel no jogo | Preços |
|---|---|
| ![Comparação de um anel no painel de vidro](docs/imagens/painel.png) | ![Preço de um item e moedas](docs/imagens/precos.png) |

As imagens são do programa com um personagem público do poe.ninja. O personagem montado na Forja é inventado, com as peças de um deles. O anel da comparação é um exemplo escrito à mão.

## Requisitos

- Windows 10 ou 11, 64 bits. Testado no Windows 11.
- Cerca de 500 MB em disco. Com a build carregada usa perto de 500 MB de memória, e mais enquanto calcula muitos anúncios.
- Path of Exile 2 em janela ou tela cheia sem borda, para os painéis aparecerem por cima.
- Não precisa ter o Path of Building instalado: o motor dele vem junto. Se você usa, a Forja avisa quando a build muda nele.

## Instalar

Baixe em [Releases](https://github.com/gbrieldias/forja-poe2/releases/latest) um dos dois pacotes:

- **Instalador:** não pede administrador. Os dados ficam em `%APPDATA%\Forja PoE2`.
- **Portátil:** extraia o zip inteiro e abra `Forja PoE2.exe`. Seus personagens ficam em `%APPDATA%\Forja PoE2`: trocar a pasta do programa não mexe neles.

O programa não tem assinatura digital, então o Windows avisa que ele é desconhecido. Confira o arquivo pelo SHA-256 que acompanha cada versão. Quando sai uma versão nova, a Forja avisa e atualiza com um clique.

Para montar o programa a partir do código, veja [docs/BUILD.md](docs/BUILD.md).

## Usar

1. **Usar os meus itens, um a um:** escolha o personagem que a Forja achou no registro do jogo. Depois copie as peças e as habilidades no jogo (Ctrl+C) e cole na Forja (Ctrl+V), e escolha os suportes na lista. Tudo é salvo na hora. Detalhes em [docs/PERSONAGEM.md](docs/PERSONAGEM.md).
   Ou **Importar uma build pronta:** cole o link ou o código e escolha a fase, se for um guia. De um guia vêm as peças do autor, não as suas.
2. **Build de referência** (opcional): cole o link do guia que você segue. A sua build não muda.
3. **Melhorar equipamento:** na aba Upgrader, clique em **Buscar melhor** ao lado de um espaço, confira as opções e pesquise. Na aba Conselheiro, escolha o objetivo e quanto quer gastar. O Conselheiro indica até três trocas e diz por quê.
4. Para raras, clique em **Buscar**. Os anúncios vêm do site oficial para a Forja, já com os de mais pontos primeiro, e cada um é calculado na sua build. Entre na sua conta se o site pedir. Para ver a lista você mesmo, use **Ver no mercado**. Para não perder algo da peça que você usa, marque a linha em **Manter na peça nova** antes de buscar.
5. No jogo, ponha o mouse num item e aperte **Ctrl+Shift+C** para comparar ou **Ctrl+D** para o preço.

### Atalhos

| Tecla | O que faz |
|---|---|
| Ctrl+Shift+C | avaliar a peça embaixo do mouse na sua build |
| Ctrl+Shift+E | pôr na build a peça embaixo do mouse |
| Ctrl+D | preço do item |
| Alt+U | o que melhorar |
| Alt+C | o craft já saiu? |
| Alt+B | sua build |
| Alt+G, Alt+E, Alt+S | habilidades, peças, números |
| Alt+T | árvore por cima da do jogo |
| F5 | ir para o hideout |
| F8 | ler as habilidades ou a ficha abertas na tela |
| F11 | mostrar ou esconder o painel |

Mudam em Painéis no jogo e só valem com o jogo na frente. O jogo não recebe a combinação, então o personagem não anda ao apertar Ctrl+D.

### Idiomas

A interface é em português do Brasil. O item e a tela do jogo são lidos em 10 idiomas, descobertos sozinhos. Nomes e atributos podem aparecer em inglês ou português. As moedas ficam sempre com o nome em inglês.

## Limites que vale conhecer

- **Os anúncios de raras não chegam sozinhos.** A Grinding Gear Games não abriu para outros programas a lista de anúncios do Path of Exile 2, e a Forja não usa endereço interno do site. Por isso eles vêm quando você clica, uma vez por clique. Detalhes em [docs/API_GGG.md](docs/API_GGG.md).
- **As peças não entram sozinhas.** O registro do jogo não diz o que está equipado, e a GGG não registra programas novos para ler o personagem pela conta. Por isso você copia cada peça uma vez.
- O texto copiado da página de anúncios foi testado com exemplos, ainda não com uma cópia real do site.
- O DPS foi comparado com a tela do jogo em uma build (diferença de 0,32%).
- As contas são as do Path of Building, com os mesmos limites dele. Veja [docs/CALCULATIONS.md](docs/CALCULATIONS.md).
- Não foi testado no Windows 10, com vários monitores nem em PC fraco.

Dúvidas e problemas comuns: [docs/FAQ.md](docs/FAQ.md).

## Privacidade e segurança

Sem conta, sem telemetria e sem servidor próprio. As builds ficam no seu PC. A senha do site é digitada no site e a Forja não a vê. Não lê a memória do jogo, não injeta nada, não joga nem compra por você. Veja [PRIVACY.md](PRIVACY.md) e [SECURITY.md](SECURITY.md).

## Desenvolver

```powershell
npm ci
npm run build:ajudante
npm run app
```

Electron, Angular, TypeScript e Node, com o Path of Building em Lua dentro de um processo auxiliar em Rust.

| | |
|---|---|
| [Montar o programa](docs/BUILD.md) | [Arquitetura](docs/ARCHITECTURE.md) |
| [Testes](docs/TESTING.md) | [Contas](docs/CALCULATIONS.md) |
| [Contribuir](CONTRIBUTING.md) | [O que falta](ROADMAP.md) |
| [Mudanças](CHANGELOG.md) | [Medições](docs/BENCHMARKS.md) |

## Créditos

As contas são do [Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2). Partes do código foram adaptadas do [Guia do Exilado](https://github.com/zahduk/guia-do-exilado). Preços do [poe.ninja](https://poe.ninja). Lista completa em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

As imagens, os nomes e os textos do jogo são da Grinding Gear Games. O programa não os distribui em arquivo de imagem: cada uma é baixada quando aparece na tela ([docs/IMAGENS.md](docs/IMAGENS.md)).

## Licença

[MIT](LICENSE), para o código próprio da Forja. As partes de terceiros seguem as licenças delas, e as imagens, os nomes e os textos do jogo ficam de fora. Detalhes em [docs/LICENSING.md](docs/LICENSING.md).
