# Da 0.5 (Rust e Slint) para a 1.0 (Electron e Angular)

Referência técnica: Guia do Exilado 0.12.2, commit `68c165c`, MIT. A 0.5 continua intacta em `../poe2-forja`.

| Parte | Na 0.5 | No Guia do Exilado | Ficou | Por quê | Limite que resta |
|---|---|---|---|---|---|
| Interface | Slint | Electron e React | Electron e Angular, telas novas | decisão do projeto; painéis e árvore mais ricos | usa mais memória que a 0.5 |
| Motor de contas | LuaJIT em Rust, sessão aberta | Path of Building em processo Lua | o da 0.5, isolado | já conferido: 0,23% de diferença máxima | 267 MB carregado |
| Leitor de tela | ONNX em Rust, 10 idiomas | não é o foco | o da 0.5 | nada equivalente no outro | conferido em parte no jogo real |
| Fases da build | só Mobalytics | conjuntos do Path of Building e Maxroll | adaptado do Guia, mais Mobalytics | mais fontes com fases reais | o Maxroll passou a dar dano na 0.3.0 |
| Acompanhar a build | pasta do Path of Building e poe.ninja | parecido | híbrido | | depende de salvar no Path of Building |
| Árvore no jogo | não havia | janela transparente com arrasto | adaptado, cores próprias | melhor ideia do outro projeto | encaixe por foto; o mouse não move o desenho |
| Mercado | busca no site oficial | consulta direta ao `/api/trade2` | busca no site, candidatos colados | o endereço é interno da GGG | não lista anúncios sozinho |
| Registro do jogo | não havia | lê o Client.txt | adaptado, só nível, desligado de fábrica | | o nível só muda ao subir |
| Diferenças e ordem | simples | lista | nova | separa o que pesa mais | a ordem é regra nossa, não conta |
| Visual | Dark Fantasy | próprio | o nosso, refeito em SCSS | identidade | |

Builds da 0.5 instalada (`%APPDATA%\ForjaPoE2\perfis.json`) entram sozinhas na primeira abertura, só por leitura. Da portátil, cola de novo o link ou o código da build em "Minhas builds".
