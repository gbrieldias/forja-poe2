# Forja PoE2 1.x

Decisão definitiva (12/2026): **Electron + Angular + TypeScript + Node.js + Lua (Path of Building)**. A versão em Rust e Slint (`../poe2-forja`, 0.5) ficou como histórico: não alterar e não voltar para ela. O Rust que resta é o ajudante (`ajudante/`), processo auxiliar que hospeda o motor Lua e o leitor de tela.

## Para quem é (1.2.0, regra permanente)

O programa é para o público geral de Path of Exile 2. Isto vale sobre qualquer orientação anterior que tenha levado a uma build específica.

- Nenhuma build pessoal é privilegiada, nenhuma classe tem prioridade, nenhuma habilidade é padrão universal, nenhum equipamento tem prioridade fixa. Exemplo dado por alguém (Eviscerate, Greatsword, valores, orçamento) é caso de teste, nunca regra.
- O que importa num item é descoberto na hora, pelo Path of Building, na build aberta. Sem peso fixo no código.
- Quem escolhe o que é melhor é a pessoa: objetivo com pesos e mínimos, gravado em cada build (`shared/objetivos.ts`). Perder dano não é piora se o objetivo é outro. O julgamento fica todo em `shared/veredito.ts`; o motor devolve só números.
- Valor de mercado, compatibilidade com a build e potencial de crafting são três respostas separadas (`shared/avaliacao.ts` na tela). O preço nunca olha para a build.
- Anúncio chega à Forja só pelo clique da pessoa. O que é conta de preço fica em `shared/anuncios.ts`, sem olhar para a build; nome de vendedor nunca sai do ajudante, só um código. O que se sabe do jogo passa por `shared/contexto.ts`, sempre com a origem; dedução nunca aparece como certeza.
- O que muda por categoria de item é dado, em `dados/categorias.json`. Exceção no código só isolada e com o motivo escrito. Categoria que ainda não existe tem que funcionar, com os filtros à mão.
- Dois modos: simples (o essencial, já escolhido) e avançado (tudo). Coisa nova entra nos dois ou só no avançado, nunca só num canto.
- Tem que servir para corpo a corpo, distância, magia, lacaios, totens, armadilhas, transformação, suporte sem dano, defesa e busca de itens. Não declarar compatibilidade sem rodar `node ferramentas/matriz.mjs` (40 builds de todas as classes).
- Textos da tela em **português do Brasil neutro**, tratando por "você" ("Abra", "Escolha"), simples e sem jargão. "Habilidade", não "skill". Moedas sempre com o nome em inglês. O idioma do jogo é descoberto à parte do idioma da tela, e o dos nomes de item é escolhido em Ajustes.
- O Guia do Exilado continua a principal referência técnica e de uso.

## Personagem (0.2.0, regra permanente; detalhes em docs/PERSONAGEM.md)

- A Forja busca não depender de programa externo. O Path of Building instalado pela pessoa nunca é obrigatório; o motor dele vem dentro.
- **Minha build** é o personagem de verdade. **Build de referência** é um guia opcional, ao lado. Ninguém precisa seguir build externa.
- O Client.txt é a fonte do personagem: classe, ascendência, nível, passivas. Só as linhas do jogo; bate-papo e nome de outras pessoas nunca são guardados, mostrados nem usados em teste. Ler só depois que a pessoa pede.
- Peças por Ctrl+C e Ctrl+V. Habilidades pela cópia ou pelo nome, com dados estruturados. Suportes escolhidos numa lista com imagem.
- O começo do programa mostra sempre **dois caminhos**, lado a lado (pedido do usuário, 25/12/2026, 0.3.0; substitui a regra de esconder a importação): os próprios itens, um a um, ou importar uma build pronta (poe.ninja, Path of Building, Maxroll, Mobalytics, pobb.in e outros). De guia vêm as peças do autor, e a tela diz isso.
- Atualização aos poucos, com histórico e desfazer. Dado que falta é dito, com o efeito, sem porcentagem inventada.
- Conexão com a conta da GGG só quando o registro de programas reabrir. Nada de botão que finge.
- Nada de recurso só para uma classe. Primeiro uso simples, que pode ficar pela metade.
- Mexeu nisso: `ferramentas/personagem.mjs` (40 iguais), `ferramentas/assistente.mjs` e, para a importação, `ferramentas/importar.mjs` com um guia de verdade.

## Regras

- `../Guia-PoE2`, `../poe2-forja` e `../referencia` não são alterados.
- Toda conta vem do Path of Building. Exceção: efeito do jogo que ele ainda não calcula, como o Ambush completo. Essa conta usa os números dele, fica descrita em docs/CALCULATIONS.md, tem teste, e a tela diz que é da Forja. Quando ele passar a calcular, a nossa sai. Fora disso, não criar fórmula. Mudança em `motor.lua` ou `motor/src/lib.rs` pede `cargo test --release`, a regressão e a matriz (docs/TESTING.md). `dados/pob` é cópia do projeto oficial: não editar.
- Regras da GGG: não chamar `/api/trade2` nem endereço interno; no máximo uma foto ou cópia por tecla apertada, só da janela do jogo; nada de temporizador lendo a tela; no máximo um Ctrl+C por tecla, desligado de fábrica; a cópia que a pessoa faz com o jogo na frente é lida uma vez, e só com `aoCopiar` ligado; no máximo um comando de bate-papo por tecla (`/hideout`, F5). Nada de memória, injeção ou automação. Existir no Guia do Exilado não prova que é permitido. Ninguém pode correr risco de punição por usar a Forja (pedido do usuário, 28/12/2026): recurso que consulta o servidor da GGG por fora do que ela documenta não entra.
- **Resistências (0.1.0, regra permanente):** nenhuma recomendação derruba uma resistência marcada abaixo do mínimo dela. Fogo, frio e raio vêm marcados em 75; caos é opcional, com mínimo próprio. Vale no veredito e na busca do site, sempre por `minimosResist`.
- **Mercado (0.27.0, regra permanente; docs/POB_TRADE_PARITY.md):** O modo padrão de Melhorar equipamento do Forja deverá manter equivalência funcional e matemática com Trade for these items e Find best do Path of Building Community para PoE2. Alterações futuras no algoritmo deverão preservar essa equivalência ou ser disponibilizadas como alternativas independentes.
  - As contas, a pesquisa e a ordem são dos arquivos originais, num processo com o Path of Building puro (`--mercado`). `mercado.lua` só preenche e lê as janelas: fórmula ou peso da Forja não entra ali.
  - "Não diminuir as resistências" (pedido do usuário, 30/12/2026) é opção à parte, desligada de fábrica, em `shared/trader.ts`. Desligada, a consulta, as notas e a ordem são exatamente as do original. Acréscimo novo segue o mesmo modelo.
  - Uma pesquisa por clique. O original repete sozinho; a Forja oferece o passo seguinte num botão.
  - Mexeu em `mercado.lua`, `main/src/builds/trader.ts` ou em `dados/pob`: `ferramentas/paridade.mjs` nas 16 partes e `tests/integration/trader.test.ts`.
- **Melhorar uma peça (modo à parte desde a 0.27.0; 0.12.0, regra permanente; detalhes em docs/ITEM_OPTIMIZER.md):** O sistema Melhorar uma peça é um otimizador contextual de builds. O equipamento atual é a referência de comparação, e seus modificadores não constituem automaticamente requisitos de pesquisa. A geração de candidatos deve considerar todas as alternativas relevantes para o personagem, incluindo modificadores ausentes, bases diferentes, sinergias e necessidades globais da build.
  - **Conselheiro (0.20.0; docs/FORJA_ADVISOR.md, OPTIMIZATION_ENGINE.md, RECOMMENDATION_ENGINE.md):** ganho de várias peças é sempre a conta do conjunto inteiro, nunca a soma. Previsão só escolhe o que calcular e nunca vai à tela. Troca que piora 5% de algo pedido não é recomendação. Uma pesquisa por clique da pessoa. Mexeu em `shared/combina.ts`: `tests/integration/conselho*.test.ts` e `ferramentas/mede-melhorar.mjs`.
  - Peso só acha candidato: quem ordena é a conta da peça inteira. Estimativa e item com preço nunca se misturam na tela. Mexeu nos pesos ou nas exigências: `tests/integration/upgrade-antes.test.ts` compara com a busca antiga.
- **Cotações (0.29.0, regra permanente):** uma fonte só para todas as telas, a API pública de trocas da GGG (`main/src/prices/moedas.ts`, contas em `shared/economia.ts`). Tela nova usa `f-cotacao` e `f-preco`; nada de taxa escrita no código nem de segunda fonte para a mesma moeda. Sem cotação, dizer que não há.
- **Dados da pessoa (0.29.0, regra permanente):** ficam fora da pasta do programa (`main/src/database/lugares.ts`), gravados sempre por `arquivo.ts`, com cópias em `copias.ts`. O lugar antigo nunca é apagado. Mudou o formato: cópia antes, e teste com arquivo antigo e com arquivo estragado.
- **Uma Forja só (0.30.0, regra permanente, pedido do usuário):** nunca duas abertas, e a que abre é sempre a mais nova que já rodou no PC (`main/src/services/programa.ts`).
- **Navegação do Atlas (0.31.0, regra permanente; docs/ATLAS.md):** uma foto por tecla, só do que já aparece. Nada de mapa, linha ou estado inventado: dúvida é "sem certeza", e proximidade não é conexão. A imagem não vai para o disco. Captura de tela do jogo não entra no repositório. Mexeu em `atlas-visao.ts` ou no modelo: medir de novo (`ferramentas/atlas/LEIA-ME.md`), contando também os ícones de mapas não achados.
- **Mapa junto (0.33.0, regra permanente; docs/ATLAS.md):** só junta leituras que a pessoa fez. Na dúvida, não encaixa: a leitura fica separada e a tela avisa. Mexeu no encaixe: medir de novo com capturas seguidas e com capturas sem relação.
- **Estratégias da rota (0.32.0, regra permanente; docs/atlas/strategy-research.md):** regra de jogo só em `dados/mapas/estrategias.json`, com fonte da versão atual que a sustente, conferida no original. Sem fonte, só a lógica do próprio mapa. O que a Forja não sabe da pessoa é nulo, nunca chute. Nota interna não vai à tela. Mexeu na conta: os oito cenários de `atlas-rota.test.ts`.
- **Guia de farm (0.31.0, regra permanente):** passo só com fonte em `farms.json`. O conselheiro nunca troca a escolha da pessoa, e o rendimento só conta o que ela anotou.
- **Dicas:** o `title` comum já vira a dica da Forja (`shared/dica.ts`). Porcentagem só quando é contada; o resto usa a linha sem número.
- **Notas da versão (0.9.1, regra permanente, pedido do usuário):** toda atualização traz as novidades em `docs/lancamentos/<versão>.md`, no formato de `MODELO.md` (Novo, Melhorado, Corrigido), escritas para quem joga. Cada item de Novo traz o guia de como usar, passo a passo (0.10.0, pedido do usuário). É o que abre em "O que há de novo?" depois de atualizar. Confere: `node ferramentas/notas.mjs origin/main`. Passo a passo em CONTRIBUTING.md. Não afrouxar a conferência para passar.
- Atualização: só do GitHub em `repository`, com SHA-256 conferido e clique da pessoa. Verifica ao abrir e a cada 10 minutos (o GitHub aceita 60 consultas por hora de cada internet, somando todos os programas). Publicar é decisão do usuário.
- Leitura duvidosa nunca vira dado confirmado. Item analisado nunca entra na build sozinho.
- Segurança das telas: sem Node, com sandbox, CSP e IPC conferido em `shared/validadores.ts`. Pedido novo precisa de regra lá. Internet só por `services/rede.ts` (lista de sites), pelo serviço de imagens (`FONTES` e, para a árvore passiva, `imagens/arvore.ts`), pela janela do Mobalytics e pela janela do mercado oficial, que é usada pela pessoa: nunca preencher nem passar verificação por ela, e nunca clicar, com uma exceção pedida pelo usuário (29/12/2026, 0.20.0): "Sum", uma vez por busca em Melhorar equipamento, e uma segunda se vier invertido. A Forja só recebe o texto da página de anúncios quando a pessoa manda: "Trazer para a Forja", Ctrl+C ou, no preço de um item, o próprio clique em "Pesquisar" ou "Trazer mais" (`trazSo`). Nesse caso a página oficial abre fora da vista (0.18.1, pedido do usuário), é lida uma vez por clique e só rola em "Trazer mais", uma vez. A janela aparece quando o site pede conta ou verificação. Nunca repetindo por tempo nem sem clique. Perguntar à página por `mainFrame.executeJavaScript`: o de `webContents` só responde depois da última imagem.
- **Texturas decorativas, fundos artificiais e ornamento medieval exagerado foram abandonados por escolha do usuário (1.1.0, 24/12/2026).** Vale sobre qualquer instrução visual anterior. Não trazer de volta nem trocar por parecido. **Identidade oficial desde a 0.5.0 (26/12/2026): Grafite & Ouro**, com vidro do próprio Windows nos painéis, três níveis de efeito e tudo em docs/DESIGN_SYSTEM.md. O Guia do Exilado ficou só como referência de uso.
- **Imagens do jogo (1.3.0, regra permanente; detalhes em docs/IMAGENS.md):**
  - Item, habilidade, moeda, passiva e classe aparecem com a imagem oficial, sempre por `f-arte` e pelo serviço `main/src/imagens`. Nada de ícone genérico, emoji ou desenho no lugar, e nada feito por inteligência artificial.
  - Sem imagem é melhor que imagem errada. Único nunca usa a arte da base.
  - A identidade é o nome em inglês (`shared/identidade.ts`), nunca o traduzido.
  - A arte é da GGG: nenhuma imagem vai dentro do programa (nem as que vêm no Path of Building: o pacote as deixa de fora), nada sai dos arquivos do jogo instalado, nada de raspar site. Licença de código não vale para a arte.
  - Imagem inteira, na proporção dela, sem textura, moldura ou brilho em volta. Exceção, a pedido (27/12/2026): a tela da árvore passiva é igual à do jogo, com as molduras e os fundos dele (docs/IMAGENS.md). A do Atlas também, desde 29/12/2026.
  - Só baixar o que aparece na tela. Catálogo que funciona não é trocado por um incompleto.
  - Mexeu no catálogo: `npm test` (cobertura e pasta certa) e olhar as telas.
- **Qualidade (0.23.0, regra permanente, pedido do usuário):**
  - Texto objetivo. Frase que repete o título, o botão ou outra frase sai. Fica o que evita erro: primeiro uso, segurança, privacidade, limite, dado incompleto e ação sem volta.
  - Português do Brasil neutro, com "você". Nada de gíria, emoji, exclamação de propaganda ou texto provisório. Um nome para cada coisa, o de docs/DESIGN_SYSTEM.md. Moedas em inglês. README.en.md em inglês natural; a interface só existe em português.
  - Medidas e peças de docs/DESIGN_SYSTEM.md. Tela só está pronta depois de aberta e olhada.
  - Segurança e privacidade não se resolvem tirando função. Sem saída, documentar a limitação.
  - Erro diz o que houve e o que fazer. Resposta que chega depois de trocar de build, peça ou tela é descartada.
  - Defeito corrigido ganha teste que falha sem a correção.
- Cores, letras e peças só de `renderer/src/estilos.scss` (docs/DESIGN_SYSTEM.md). Mudou o painel ou o vidro: `ferramentas/fotos-vidro.mjs`, nos três níveis, sobre fundo claro, escuro e cheio. Mudou a tela: `ferramentas/tamanhos.mjs` e olhar as fotos em 1100x640 e 2560x1440. Mudou o que ela faz: `ferramentas/percorre.mjs`.
- No Bash: `unset NoDefaultCurrentDirectoryInExePath` antes do `cargo`. Depois de `cargo test`, `npm run build:ajudante` de novo antes de empacotar: o teste recompila o ajudante com os caminhos da máquina dentro.
- `ferramentas/testa-painel.mjs` usa a tela e o teclado: só com o PC parado. As imagens de `ajudante/testes/telas` são simuladas; não apresentar como do jogo.
- Código adaptado de terceiros entra em THIRD_PARTY_NOTICES.md. Dependência nova: `npm run licencas`.
- Build, item, foto ou nome de quem usa não entra no repositório: exemplos vêm de `dados/builds.json`. `imagens/`, `entrega/` e `matriz.json` ficam só no PC.
- Documentos: guia de uso em README.md, detalhes em `docs/`, o que falta só em ROADMAP.md.
