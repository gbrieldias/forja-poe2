# Motor Lua

`forja-ajudante.exe --motor <dados>` abre o LuaJIT, carrega o Path of Building sem janela e `motor.lua`, e troca linhas JSON pela entrada e saída: `{"op","a","n"}` vai, `{"ok"|"erro","n"}` volta.

- O LuaJIT continua hospedado em Rust: o motor da 0.5 já estava conferido com o Path of Building, e o leitor de tela também depende dele.
- **Memória:** o Path of Building deixa o lixo crescer 4 vezes antes de limpar. Ao carregar, isso prendia 403 MB para 139 MB usados. Com limpeza a 110% durante o carregamento ficou em 267 MB, com 0,4 s a mais para abrir.
- **Runas:** o Path of Building refaz essas linhas ao ler a peça. Para medir quanto uma runa pesa, ela é desligada pelo recurso dele (`disabled`), não apagada do texto. A 0.5 mostrava 0% nesse caso.
- Atualizar o Path of Building: trocar `dados/pob`, rodar `node ferramentas/gera-dados.mjs`, `cargo test --release` e gravar referências novas.
