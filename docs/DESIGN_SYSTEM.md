# Sistema visual

Ferramenta de ARPG moderna: escura, limpa, compacta. Referência de organização e cor: Guia do Exilado. A fonte da verdade é `renderer/src/estilos.scss`; nenhuma tela define cor própria fora dos dados do jogo (elementos, árvore).

**Proibido, por escolha do usuário (24/12/2026):** textura, moldura, canto ou divisória ornamentada, runa, relevo, vinheta, degradê metálico, brilho, sombra interna, imagem decorativa de fundo e letra medieval. Não trazer de volta nem trocar por parecido. O Guia do Exilado tem grão, degradês e a letra Cinzel: essas partes não foram copiadas.

## Cores

Tiradas do código do Guia (`assets/styles.scss`) e ajustadas para contraste.

| Uso | Valor |
|---|---|
| Fundo, barra e menu | `#181613`, `#1c1916` |
| Painel, elevado, passar o mouse, marcado | `#221e1a`, `#2b2621`, `#302a24`, `#3a2a1c` |
| Campo | `#14110e` |
| Linhas | `#36302a`, `#4a4036` |
| Texto: título, normal, segundo, fraco, desligado | `#f1ebe0`, `#e4ded3`, `#cdc4b5`, `#a89f90`, `#7f776a` |
| Destaque | cobre `#c98a52`, claro `#e0a871` |
| Ganho, perda, alerta, informação | `#7fd18b`, `#ec6a5a`, `#f1c453`, `#7cc7ff` |
| Único, raro, mágico, comum | `#e0843f`, `#f4e36b`, `#9aa8ff`, `#d5d0c8` |

Superfície sempre lisa. Cor nunca é o único sinal: há número, palavra ou forma. Cor de gema (força, destreza, inteligência) vai num ponto ao lado do nome, porque nome vermelho parece erro.

## Letra

Source Sans 3, com Segoe UI e as letras do Windows para coreano, japonês, chinês e tailandês. Normal 14, auxiliar 12, título de painel 15, título da tela 20, número principal 17 a 26. Números em colunas de mesma largura. Sem caixa alta em rótulo.

## Peças

- `.quadro` com `header`: painel. Não pôr um dentro do outro.
- `.bt`, `.bt.brasa` (a ação principal da tela), `.bt.perigo`, `.leve`, `.so` (só ícone, sempre com `title` e `aria-label`), `.grupo` (poucas opções coladas).
- Lista de coisas comparáveis é `table`; cabeçalho que ordena é `<th fOrd="coluna" [ordem]="ordem">` com a classe `Ordem` (`shared/tabela.ts`). Linha sem valor fica sempre no fim.
- `.par` (nome e valor), `.marca` (estado curto), `.chip`, `.faixa` (aviso), `.abas`.
- `f-modo` (simples ou avançado) no alto das telas de itens; `f-objetivo`; `f-avaliacao` (as três abas de um item, igual na página e no painel); `f-mudancas` (antes, depois, diferença).
- `.col2`, `.col2.lado`, `.col3`: colunas que se juntam pela largura do espaço, não da janela.
- Ícones de função: traço do Lucide em `arte/linha`, na cor do texto. Item, habilidade, moeda e passiva nunca têm ícone genérico: só a imagem do jogo.

## Imagens do jogo

- `f-arte` (`peca`, `gema`, `passiva` ou `classe`; `t` é o lado): caixa fixa, imagem inteira, na proporção dela. Sem imagem, contorno tracejado. Classe `caixinha` põe fundo mais claro: usar em miniatura de peça, porque arma escura some no painel.
- `f-nome-peca` (imagem, nome, base), `f-moeda` (quantia e ícone), `f-escolhe-moeda` (lista com ícone), `f-item` (peça inteira), `f-lado-a-lado` (em uso, resultado, nova), `fDica` (dica ao passar o mouse; `f-dica` uma vez por janela).
- Tamanhos: moeda 16 a 22; suporte 26; habilidade em lista 32 a 44; peça em lista 32 a 48; detalhe 96.
- Borda da peça na cor da raridade. Cor na comparação: verde maior, vermelho menor, cinza igual, amarelo mudou sem dar para dizer se é melhor.

## Tamanho

Automático: 100% até 2399 de largura, 115% a partir de 2400, 150% a partir de 3400, e menor que 100% abaixo de 980. Também muda à mão em Ajustes. Depois de mexer numa tela: `node ferramentas/tamanhos.mjs <pasta>` e olhar as fotos.
