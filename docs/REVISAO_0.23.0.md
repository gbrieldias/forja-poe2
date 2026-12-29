# Revisão da 0.23.0

Feita em 29/12/2026 sobre a 0.22.2. Nenhuma função foi retirada. A única novidade é a árvore do Atlas com a arte do jogo, pedida antes da revisão.

## Código

- 19 defeitos corrigidos no processo principal, 24 pontos nas telas e 6 achados numa segunda leitura do que tinha mudado. Os principais estão nas notas da versão.
- Funções repetidas de texto (15 cópias) juntas em `shared/texto.ts`. Um pedido interno sem uso (`melhora.rende`) saiu.
- Fórmulas de dano e defesa: nenhuma mudança. A comparação de percentuais com referência zero mudou só na exibição.

## Uso e textos

- Mais de 120 textos encurtados ou corrigidos, com um nome só para cada coisa (docs/DESIGN_SYSTEM.md, "Nomes").
- Abrir e falhar têm a mesma cara em Árvore, Atlas, Genesis Tree, Farm e Corrigir minha build, com "Tentar de novo".
- Avisos novos: mudança que não entra no disco, build grande demais.
- Português: neutro, com "você". Inglês: só README.en.md, revisado. A interface existe apenas em português; uma em inglês seria função nova.

## Visual

- Cabeçalhos, tabelas e margens alinhados. O lugar da barra de rolagem fica reservado.
- Cor da gema num ponto, ação repetida em lista mais discreta, coluna vazia fora de Equipamento, buraco fora de Números.
- 32 endereços de tela em 23 tamanhos (de 683 a 3840 de largura, escalas de 100% a 200%): 736 medidas, nenhuma cortada ou vazando.

## Segurança e privacidade

| Nível | O que era | Estado |
|---|---|---|
| Médio | Código de build feito para travar a leitura | corrigido, com teste |
| Médio | Programa sem assinatura digital | aberto: depende de certificado pago |
| Baixo | Senha de gerenciador podia ser regravada sem a marca que a protege | corrigido |
| Baixo | Nome do usuário do Windows no registro de erros | corrigido, com teste |
| Baixo | Ferramentas de desenvolvedor abertas nas janelas de sites | fechadas no programa pronto |
| Baixo | Privilégio extra para `file://` no Electron | desligado, conferido no pacote |
| Informativo | Avisos do `npm audit` nas ferramentas de montagem (8) | não vão no programa; deixados no ROADMAP |

Dependências que vão no programa: `npm audit` sem avisos.

## Desempenho

Duas medições de cada, alternadas, com a mesma build. Feitas antes das seis últimas correções, que não mexem no que roda parado.

| | 0.22.2 | 0.23.0 |
|---|---|---|
| Janela pronta | 245 e 235 ms | 374 e 244 ms |
| Build calculada | 6,0 e 5,6 s | 5,7 e 5,5 s |
| Memória, aberto e parado | 508 e 501 MB | 504 e 503 MB |
| Memória, minimizado | 137 e 132 MB | 137 e 136 MB |
| Processador, parado | 0,04% e 0,01% | 0,02% e 0,02% |

Não houve ganho nem perda além da variação. Dois terços da memória são o motor do Path of Building, e reduzir isso mexeria nos cálculos.

## Testes

- Unidade: 296 passam, 0 falham, 1 pulado (precisa de um registro de jogo de verdade).
- Integração com o motor: 62 passam, 0 falham.
- Percurso no programa empacotado, clicando em tudo: 80 passos certos. Depois dele mudou uma linha de estilo em Equipamento; o pacote refeito foi aberto, calculou a build sem erro, e as 736 telas foram medidas de novo.
- No primeiro percurso, 2 passos falharam porque o roteiro lia "340,2" com ponto. Mudou a leitura do roteiro, não o que ele exige.

## O que foi e o que não foi conferido

- **Preservado e testado:** importar build, comparar, melhorar, conselheiro, preço, runas, craft, filtros, histórico, ajustes, idiomas dos itens, imagens ligadas e desligadas.
- **Corrigido e testado:** o que está em `tests/unit/revisao.test.ts` e o aviso de gravação, visto na tela.
- **Não conferido:** painéis e teclas com o jogo aberto, F5 com uma senha copiada, busca no site oficial com a conta aberta, importação de um guia do Mobalytics de verdade, Windows 10, mais de um monitor, instalação por cima da versão anterior.
- **Não revisado em imagem:** os passos de Meu personagem, porque a tela mostra os personagens do registro do jogo. Foram medidos, sem defeito, mas não olhados. O vidro dos painéis também não foi refotografado; o estilo dele não mudou.
- **Limites de fora:** a GGG não oferece lista de anúncios nem registro de programas novos (docs/API_GGG.md).
