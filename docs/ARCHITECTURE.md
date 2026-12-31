# Arquitetura

```
janela principal ─┐                       ┌─ forja-ajudante --motor   Lua: minha build
painel no jogo   ─┼─ ponte ─ processo ────┼─ forja-ajudante --motor   Lua: fase da referência (sob demanda)
árvore no jogo   ─┘  (IPC)   principal    └─ forja-ajudante --olho    leitor de tela (sob demanda)
                                           └─ forja-ajudante --mercado  Lua: Path of Building puro, para a aba Upgrader (sob demanda)
                                           └─ forja-ajudante --teclas  segura os atalhos (só com o jogo na frente)
                                           └─ cópia do ajudante --troca  troca os arquivos depois que a Forja fecha
```

| Pasta | O que tem |
|---|---|
| `main/src/app` | entrada, teclas, ligação dos pedidos |
| `main/src/builds` | estado (`forja.ts`), importadores, vigia da pasta do Path of Building |
| `main/src/client-log/historia.ts`, `main/src/builds/personagem.ts` | o personagem pelo registro do jogo (PERSONAGEM.md) |
| `main/src/pob` | fila do ajudante, sessão do motor, leitura do XML, a build escrita a partir do personagem (`build-nova.ts`) |
| `main/src/overlay`, `windows`, `game` | painel, árvore, janela principal, janela do jogo |
| `main/src/prices`, `trade`, `clipboard`, `client-log`, `services` | cotações, busca, item copiado, registro do jogo, rede |
| `main/src/imagens` | lista de imagens, quem acha a de cada item, busca e guarda (IMAGENS.md) |
| `main/src/builds/conselheiro.ts`, `shared/combina.ts`, `shared/explica.ts` | que peças trocar juntas, os planos e as frases (FORJA_ADVISOR.md) |
| `main/src/builds/trader.ts`, `shared/trader.ts` | a aba Upgrader: o Trader do Path of Building (POB_TRADE_PARITY.md) |
| `main/src/windows/mercado.ts` | janela do mercado: a barra da Forja em cima, o site isolado embaixo |
| `main/src/services/versao.ts` | procura, confere e instala a versão nova (BUILD.md) |
| `main/src/overlay/foco.ts` | passa o teclado do jogo para o painel e de volta |
| `preload` | a ponte: `forja.pede(nome, dados)` e `forja.ouve(evento)` |
| `renderer` | Angular: uma tela por arquivo em `features`, carregada quando aberta |
| `shared` | tipos, validadores, identidade dos itens, diferenças, fases, teclas |
| `ajudante` | Rust: motor Lua, leitor de tela, textos em 10 idiomas, atalhos |
| `ferramentas` | montar, medir, fotografar e percorrer o programa |
| `dados` | Path of Building, listas do jogo, modelos do leitor |

- **Análise de uma peça:** `builds/analise.ts` conduz; `builds/otimizador.ts` monta e sonda, com cache por build, habilidade e nível; `builds/pontos.ts` acerta os pesos; `trade/busca.ts` só escreve o endereço. O que é decisão sem conta fica em `shared`: `otimiza` (exigências e papéis), `diagnostico`, `recomenda`. Pedido `melhora.analisa`, progresso no evento `analise`, `melhora.cancela` para no próximo lote. Na tela, `features/melhorar.ts` e os quadros de `melhorar-partes.ts`.
- **Melhorias:** `main/src/builds/melhorias.ts` guarda a fila de anúncios da build aberta (separa, tira repetidos, calcula em lotes, para, recalcula quando a build muda). `renderer/src/app/core/melhoria.ts` junta isso com os únicos e ordena. O preço do Ctrl+D usa o mesmo leitor de anúncios.
- **Preço de um item:** Ctrl+D ou colar → `preco.consulta` (motor lê o item, `trade/categorias.ts` marca) → `features/filtros.ts` monta os filtros → `preco.link` (`trade/busca.ts`) → `windows/mercado.ts` abre o site → a pessoa clica em trazer → `preco.anuncios` → o ajudante (`nucleo/src/tela.rs`) separa os anúncios → `Forja.precosCopiados` soma à pesquisa, tira repetidos e converte → `features/anuncios.ts` desenha. Estimativa, agrupamento, filtros e "novo desde a última vez" são contas puras em `shared/anuncios.ts`. As 20 últimas pesquisas ficam na memória, pelo endereço; as acompanhadas, em `forja.json`.
- **Contexto do jogo:** `shared/contexto.ts` junta os sinais que já existem (janela, `RegistroMapas`, build aberta, liga, painéis) num só `Contexto`, com a origem de cada campo. Sai no pedido `jogo.contexto` e no evento `contexto`, que só é mandado quando algo mudou. Não há relógio próprio: quem avisa é a troca de janela, a leitura do registro, a build e os ajustes. O registro é lido a cada 2 s só com o jogo na frente.
- Um só dono do estado: `Forja`. As telas recebem uma cópia a cada mudança e nunca calculam dano.
- Dados salvos em `forja.json`, com gravação por arquivo temporário. Não há SQLite: são poucas builds e um histórico de até 300 itens, e um banco nativo só traria mais uma dependência.
- **Onde ficam os dados** (`main/src/database/lugares.ts`): o que não se recupera em `%APPDATA%\Forja PoE2`, o resto (imagens, trocas, sessão do site, diário) em `%LOCALAPPDATA%\Forja PoE2`, no instalador e no portátil. Com `dados-aqui.txt` ao lado do programa portátil, tudo fica em `usuario`. `FORJA_USUARIO` manda nos dois, para os testes.
- **Mudança de quem vinha da `usuario`** (`muda`): copia para `.mudando`, confere o SHA-256 de cada arquivo e a quantidade de personagens, guarda uma cópia dos dois lados, junta sem duplicar, e só então grava `forja.json` e `mudanca.json`. Interrompida, recomeça. Falhou, a Forja abre com a pasta antiga e diz por quê em Ajustes. A antiga nunca é apagada.
- **Cópias de segurança** (`copias.ts`): `copias/*.forja-copia`, uma por dia, antes de versão nova, de restaurar e de importar. Texto comprimido com o SHA-256 do conteúdo; a que não confere não é restaurada.
- **Economia** (`main/src/prices/moedas.ts` e `shared/economia.ts`): um serviço só para todas as telas. `juntaCotacao` entrega em `Estado.mercado` a cotação oficial, ou a média do poe.ninja se ela faltar, com fonte, liga e os dois horários. Nenhuma tela converte por conta própria.
- **Dica ao passar o mouse:** `f-dica` pega todo `title` da janela e mostra no lugar da caixa do Windows.
- A janela da árvore é destruída ao fechar. O painel só existe depois do primeiro uso. O leitor desliga após 2 min, o motor após 10 min (muda em Ajustes).
