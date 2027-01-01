# Sistema visual: Grafite & Ouro

Identidade oficial desde a 0.5.0 (26/12/2026, pedido do usuário; substitui o visual anterior). Grafite escuro, detalhes em ouro, vidro de verdade nos painéis do jogo, tudo compacto. A fonte da verdade é `renderer/src/estilos.scss`; nenhuma tela define cor própria fora dos dados do jogo (elementos, árvore). O Guia do Exilado continua referência de uso, não de aparência.

**Continua proibido:** textura, grão, moldura ou canto ornamentado, runa, relevo, pedra, imagem decorativa de fundo, emoji como ícone, e animação com a tela parada (a única exceção é a abertura do programa, uma vez, que clique ou tecla pula). Gradiente só os do arquivo, discretos.

**Marca:** o logo inteiro (`arte/marca/logo.svg`, componente `f-logo`) no topo das janelas e em Sobre; só a bigorna (`f-icone n="bigorna"`) no ícone do programa e onde o nome não cabe. O vetor sai da imagem original com `ferramentas/traca-logo.cjs`, e os ícones, com `ferramentas/gera-marca.cjs`.

## Cores

| Uso | Valor |
|---|---|
| Fundo | de `#191b20` a `#0b0c0f`; sem gradiente, `#101114` |
| Quadros | de `#2b2e36` a `#1a1c21`, linha `rgb(255 255 255 / .14)` |
| Ouro: normal, claro, escuro | `#e3bd76`, `#f5dda8`, `#b68a48` |
| Marcado | ouro translúcido que some para a direita, contorno ouro |
| Ganho, perda, alerta, informação | `#75eda0`, `#ff747c`, `#f1c36d`, `#86b9f5` |

Ouro é ação principal, seleção e foco: um botão cheio por quadro. Cor nunca é o único sinal: há número, palavra ou forma. Cor de gema vai num ponto ao lado do nome, porque nome vermelho parece erro.

## Vidro e níveis

- `poeVidro` (main) pede o acrílico do Windows 11 22H2; a tela só clareia o próprio fundo (`--vidro`). `backdrop-filter` não enxerga o que está atrás da janela: não usar para isso.
- Classes no `html`, postas por `core/aparencia.ts`: `fosco` (vidro ligado), `liso` (sem gradiente), `sem-sombra`, `anima`. `--luz` vai de 0 a 1 com os gradientes e reflexos.
- Níveis em `NIVEIS` (`shared/constantes.ts`): Econômico, Equilibrado (padrão), Premium. Efeito novo respeita os três, e o texto precisa ser legível em todos, sobre fundo claro, escuro e cheio: `ferramentas/fotos-vidro.mjs`.
- `FORJA_SEM_VIDRO=1` simula um Windows sem suporte.

## Letra

Source Sans 3, com Segoe UI e as letras do Windows para coreano, japonês, chinês e tailandês. Auxiliar 12, normal 14, valor 15, título de quadro 16, título da tela 24, número principal 26 a 36. Números em colunas de mesma largura. Caixa alta só em cabeçalho de tabela e nos rótulos da comparação.

## Movimento

De 100 a 180 ms, só como resposta ao que a pessoa fez, e nenhum com Animações desligadas ou quando o Windows pede menos movimento. A exceção é o andamento de um trabalho.

Outra exceção, a pedido (31/12/2026): o halo do próximo mapa, na rota do Atlas, respira devagar. Só com Animações ligadas.

## Andamento e estados

- `f-barra`: trabalho com começo e fim. A porcentagem só aparece com `feito`, uma contagem de verdade; sem ela, a barra corre sem número. Nenhuma porcentagem é estimada.
- `.correndo`: linha indeterminada. No alto da janela, `loja.trabalhando()` a mostra enquanto algo que a pessoa pediu está em curso.
- `.gira` dentro do botão que está trabalhando; `.vulto` no lugar do que ainda vem.
- `.espera`: o aviso só aparece depois de 250 ms, para o que é instantâneo não piscar.
- Dado velho continua na tela enquanto o novo não chega. Erro diz o que fazer e tem "Tentar de novo"; o detalhe técnico vai para o diário.
- `f-cotacao`: a hora da cotação, com ponto verde (boa) ou amarelo (mais de três horas). `f-preco`: a moeda cobrada em destaque e, abaixo, "≈" o valor em outra.

## Dica ao passar o mouse

Basta `title`: `f-dica` mostra o texto no visual do programa, depois de 380 ms, também pelo teclado, sem sair da janela. Uma ou duas frases. Aviso essencial não vai em dica: fica à vista.

## Peças

- `.quadro` com `header`: painel. Não pôr um dentro do outro.
- `.bt`, `.bt.prim` (a ação principal da tela), `.bt.perigo`, `.leve`, `.so` (só ícone, sempre com `title` e `aria-label`), `.grupo` (poucas opções coladas).
- Lista de coisas comparáveis é `table`; cabeçalho que ordena é `<th fOrd="coluna" [ordem]="ordem">` com a classe `Ordem` (`shared/tabela.ts`). Linha sem valor fica sempre no fim.
- `f-regua` (controle de arrastar com o valor), `f-troca` (seu item, item novo e ganho em destaque; a mesma na página e no jogo), `.logo` (bigorna e nome), `.solto` (o que flutua), `.surge` (entrada curta).
- `.par` (nome e valor), `.marca` (estado curto), `.chip`, `.faixa` (aviso), `.abas`.
- `f-modo` (simples ou avançado) no alto das telas de itens; `f-objetivo`; `f-avaliacao` (as três abas de um item, igual na página e no painel); `f-mudancas` (antes, depois, diferença).
- `.col2`, `.col2.lado`, `.col3`: colunas que se juntam pela largura do espaço, não da janela.
- Ícones de função: traço do Lucide em `arte/linha`, na cor do texto. Item, habilidade, moeda e passiva nunca têm ícone genérico: só a imagem do jogo.

- `f-abrindo` (`erro`, `denovo`): enquanto a tela abre, e o erro com "Tentar de novo". Nada de texto solto fora de um quadro.
- Cor da gema: classe `gem` com `c-forca`, `c-destreza` ou `c-inteligencia`. Vira um ponto antes do nome; o nome fica na cor do texto, para não parecer erro.
- Uma ação dourada (`.prim`) por tela. Ação que se repete em cada linha é `.leve`.

## Medidas

- Espaços de 4 em 4: 4, 8, 12, 16 e 24. Entre quadros, 12. Dentro do quadro, 14 dos lados.
- Título, texto e tabela do quadro começam na mesma margem. `.leve` no começo da linha leva `rente`, para alinhar a letra e não a caixa.
- O lugar da barra de rolagem fica reservado, para a página não andar. Item ativo do menu muda de cor, não de peso.
- Número em coluna à direita, com `num`. Linha longa de texto para em 72 letras.

## Nomes

Um só para cada coisa: Minha build, Build de referência, Importar uma build pronta, Equipamento, Melhorar equipamento, Comparar peça, Consultar preço, Habilidade principal, Árvore passiva, Ajustes, Painéis no jogo, Histórico, Limpar filtros, Valor estimado. "A Forja", no feminino.

## Imagens do jogo

- `f-arte` (`peca`, `gema`, `passiva` ou `classe`; `t` é o lado): caixa fixa, imagem inteira, na proporção dela. Sem imagem, contorno tracejado. Classe `caixinha` põe fundo mais claro: usar em miniatura de peça, porque arma escura some no painel.
- `f-nome-peca` (imagem, nome, base), `f-moeda` (quantia e ícone), `f-escolhe-moeda` (lista com ícone), `f-item` (peça inteira), `f-lado-a-lado` (em uso, resultado, nova), `fDica` (dica ao passar o mouse; `f-dica` uma vez por janela).
- Tamanhos: moeda 16 a 22; suporte 26; habilidade em lista 32 a 44; peça em lista 32 a 48; detalhe 96.
- Borda da peça na cor da raridade. Cor na comparação: verde maior, vermelho menor, cinza igual, amarelo mudou sem dar para dizer se é melhor.

## Tamanho

Automático: 100% até 2399 de largura, 115% a partir de 2400, 150% a partir de 3400, e menor que 100% abaixo de 980. Também muda à mão em Ajustes. Depois de mexer numa tela: `node ferramentas/tamanhos.mjs <pasta>` e olhar as fotos.
