# Testes

```
npm run tipos
npm test                                    # regras, rede, preços, gravação; sem internet e sem abrir nada
npm test -- motor                           # com o Path of Building, 2 minutos; usa um personagem público, ou FORJA_BUILD=<build.xml>
cd ajudante && cargo test --release
./ajudante/target/release/examples/regressao.exe dados/builds.json ajudante/testes/ref0.json   # e 1, 2, 3; antes: npm run build:ajudante -- --examples
# --examples compila só os exemplos: npm test, matriz e personagem usam o forja-ajudante.exe, que pede npm run build:ajudante, sem nada rodando com ele
# os números de ref0 a ref3 são do Path of Building 0.28.1. Ao trocar a versão dele: rode o motor novo com o dados/pob antigo, explique cada diferença, e só então regrave com --grava
node ferramentas/notas.mjs origin/main        # as notas da versão: formato, e se a mudança veio com elas
node ferramentas/falta.mjs <saída.json>       # o que nem o Path of Building nem a Forja leem
node ferramentas/matriz.mjs 8                # 40 builds de todas as classes por tudo que a Forja calcula, 3 minutos; em partes: 8 b00,b01
node ferramentas/personagem.mjs 6            # 40 personagens refeitos no modelo próprio contra o Path of Building, 1 minuto
node ferramentas/assistente.mjs <pasta limpa> [build] [largura altura]   # do primeiro uso ao personagem pronto, com um registro inventado
node ferramentas/importar.mjs <pasta limpa> <link público do Maxroll ou Mobalytics> [largura altura]   # importar uma build pronta, pela tela; baixa o guia uma vez
node ferramentas/aviso-pob.mjs <pasta limpa> # a build muda no Path of Building: avisa, atualiza, ignora
node ferramentas/testa-hideout.mjs <pasta> <chat falso> [exe]        # a tecla do hideout; o chat falso sai de chat-falso.ps1: PC parado
node ferramentas/fotos.mjs <pasta> <build.xml> 1100 640
node ferramentas/testa-painel.mjs <pasta> <PathOfExileTeste.exe> <python com Pillow> [exe]     # usa a tela: PC parado
node ferramentas/mede.mjs <pasta de usuário> <exe>
node ferramentas/mede-melhorar.mjs motor|combina <build> <espaços>   # o otimizador contra a força bruta, até 1 minuto por cena
node ferramentas/paridade.mjs <Path of Building oficial> 1/16 [saida.json]       # a aba Upgrader contra o original; 16 partes (POB_TRADE_PARITY.md)
node ferramentas/percorre.mjs <pasta> <build.xml> <item.txt>        # usa o programa como uma pessoa
node ferramentas/tamanhos.mjs <pasta>                               # todas as telas em 23 tamanhos; em partes: 1/3, 2/3 e 3/3, cada uma com a sua pasta
node ferramentas/fotos-vidro.mjs <pasta> <item.txt> [fundo.png] [níveis]  # o vidro de verdade sobre fundo claro, escuro e cheio; mostra as janelas por alguns segundos
node ferramentas/fotos-agora.mjs <pasta>                           # o quadro do que fazer agora, sem o jogo
node ferramentas/fotos-painel.mjs <pasta>                          # painéis do jogo, sem o jogo
node ferramentas/testa-campo.mjs <pasta> <jogo falso> [exe]         # campos do painel com mouse e teclado de verdade: PC parado
node ferramentas/testa-atualiza.mjs <pasta vazia> <pasta usuario>                # atualização inteira contra um GitHub local
node ferramentas/testa-painel.mjs <pasta> <jogo falso> <python> - vida   # minimizar, fechar e reabrir o jogo
```

O jogo falso sai de `ferramentas/jogo-falso.ps1`. Mudança em leitura de tela pede o exemplo `precisao` do `visao`. O teste do Eviscerar é só um exemplo; com FORJA_BUILD, supõe uma build com espada de duas mãos.

Nenhum teste lê o registro real do jogo: `tests/log-falso.ts` inventa um, com nomes inventados, e o assistente para se o arquivo em uso não for ele.

`servicos.test.ts` responde no lugar dos sites: 403, 404, 429, 500, tempo esgotado, sem internet, resposta cortada e desvio para outro endereço. Também confere anúncios repetidos, sem preço e velhos, parar no meio, motor que cai, ajustes corrompidos e gravação que falha.

`anuncios.test.ts`, com o motor, leva uma página inventada até a lista: soma da segunda página, anúncio que baixou de preço, pesquisa acompanhada e nome de vendedor que não pode sobrar em lugar nenhum. Uma página de verdade do site ainda não foi testada. `contexto.test.ts` confere o que a Forja sabe do jogo com um registro inventado, com gente do grupo e conversa no meio.

`cargo test -p motor` compara 23 trocas de peça com a mesma peça vestida de verdade, em builds diferentes, inclusive peças que concedem habilidade.

A matriz confere, em cada peça de cada build: a própria peça não muda nada, tem categoria e filtro para a busca, os espaços livres fecham com os atributos, os atributos rendem em algum objetivo e a busca sai com pesos válidos. No fim, medir não pode ter mudado a build. As builds são de dano direto, contínuo, veneno, sangramento, ignição, lacaios, totem, magia, arco, corpo a corpo e transformação. Três delas entram também sem nenhuma gema, para o caso de suporte e de personagem novo. Raridade de itens e movimento são conferidos em todas. **Não há na matriz:** build de armadilha.

`imagens.test.ts` e `cobertura.test.ts` conferem a imagem de todas as bases, únicos e gemas do Path of Building e de tudo que 40 builds usam. Endereço existir não prova que a imagem é a certa: a comparação com as imagens do Guia está em IMAGENS.md. O roteiro `percorre` confere que elas chegam na tela e que desligar não deixa imagem quebrada.

`conselheiro.test.ts` e `conselho*.test.ts` são do Conselheiro: regras dos planos, conjunto igual a vestir uma a uma, o melhor que existe contra a força bruta, e planos em builds de lacaios, dano contínuo, segundo conjunto de armas e escudo. O mapa dos cenários está em RECOMMENDATION_ENGINE.md.

`upgrade*.test.ts` são do otimizador: dez situações em que copiar a peça em uso daria a resposta errada, builds de classes diferentes, e a busca antiga contra a nova num mercado simulado (`tests/apoio`).

A matriz também analisa até quatro espaços e calcula os únicos de um espaço de cada build.

A janela do mercado foi aberta no site oficial até a tela de entrada, e fechá-la não encerra o programa. O ícone perto do relógio é testado com `FORJA_BANDEJA=1`: com `--oculta`, sem isso, fechar encerra. Entrar na conta e pesquisar dentro dela não foi testado: isso é com a pessoa.

O jogo real foi usado em 24/12/2026 para painel, item, skills e ficha; o encaixe da árvore foi testado em imagens gravadas dele, de 768 a 1440 de altura. A 1.0.2 foi testada com as imagens daquela sessão em que a leitura falhou, não com o jogo aberto. Não testado: tela do mercado do jogo, Windows 10, mais de um monitor, outras contas de usuário.
