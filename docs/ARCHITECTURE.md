# Arquitetura

```
janela principal ─┐                       ┌─ forja-ajudante --motor   Lua: minha build
painel no jogo   ─┼─ ponte ─ processo ────┼─ forja-ajudante --motor   Lua: fase da referência (sob demanda)
árvore no jogo   ─┘  (IPC)   principal    └─ forja-ajudante --olho    leitor de tela (sob demanda)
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
| `main/src/windows/mercado.ts` | janela do mercado: a barra da Forja em cima, o site isolado embaixo |
| `main/src/services/versao.ts` | procura, confere e instala a versão nova (BUILD.md) |
| `main/src/overlay/foco.ts` | passa o teclado do jogo para o painel e de volta |
| `preload` | a ponte: `forja.pede(nome, dados)` e `forja.ouve(evento)` |
| `renderer` | Angular: uma tela por arquivo em `features`, carregada quando aberta |
| `shared` | tipos, validadores, identidade dos itens, diferenças, fases, teclas |
| `ajudante` | Rust: motor Lua, leitor de tela, textos em 10 idiomas, atalhos |
| `ferramentas` | montar, medir, fotografar e percorrer o programa |
| `dados` | Path of Building, listas do jogo, modelos do leitor |

- **Melhorias:** `main/src/builds/melhorias.ts` guarda a fila de anúncios da build aberta (separa, tira repetidos, calcula em lotes, para, recalcula quando a build muda). `renderer/src/app/core/melhoria.ts` junta isso com os únicos e ordena. O preço do Ctrl+D usa o mesmo leitor de anúncios.
- Um só dono do estado: `Forja`. As telas recebem uma cópia a cada mudança e nunca calculam dano.
- Dados salvos em `forja.json`, com gravação por arquivo temporário. Não há SQLite: são poucas builds e um histórico de até 300 itens, e um banco nativo só traria mais uma dependência.
- Portátil: com `portatil.txt` ao lado do programa, tudo fica em `usuario`. Instalado: `%APPDATA%\Forja PoE2`.
- A janela da árvore é destruída ao fechar. O painel só existe depois do primeiro uso. O leitor desliga após 2 min, o motor após 10 min (muda em Ajustes).
