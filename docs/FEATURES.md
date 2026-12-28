# Funções

- **Meu personagem, sem outro programa:** classe, ascendência, nível e passivas pelo registro do jogo; peças e habilidades por Ctrl+C e Ctrl+V; suportes escolhidos numa lista. Mais de um personagem, histórico e desfazer (PERSONAGEM.md).
- **O que falta:** cada parte do personagem aparece como completa, parcial, pendente ou para conferir, com o efeito na conta.
- **Dois caminhos no começo:** os próprios itens, um a um, ou uma build pronta de uma vez.
- **Minha build também por:** poe.ninja, guias do Maxroll e do Mobalytics (com escolha da fase), código ou arquivo do Path of Building, pobb.in, pastebin, poe2db. Quando o arquivo do Path of Building muda, a Forja avisa e atualiza com um clique, ou sozinha, como preferir em Ajustes. Para código colado, pergunta se o arquivo novo é a mesma build.
- **Conjuntos do Path of Building:** troca de gemas, peças e árvore salvos na build. Quando o arquivo do Path of Building é salvo de novo, vale o conjunto ativo nele.
- **Referência:** Mobalytics, Maxroll e tudo acima, com as fases do autor. Fica ao lado da sua build, nunca no lugar.
- **Diferenças e progressão:** gemas, suportes, peças, passivas e níveis; o que entra e sai em cada fase.
- **Árvore passiva:** na janela e por cima do jogo, onde se encaixa sozinha.
- **Pôr na build** a peça que está embaixo do mouse, com uma tecla.
- **Avaliar um item em três partes:** valor de mercado, compatibilidade com a build e potencial de crafting (ITEM_OPTIMIZER.md).
- **Objetivos por build:** 19 prontos ou próprios, com pesos e mínimos. Valem para comparar, melhorar e buscar.
- **Melhorar uma peça:** únicos à venda e anúncios trazidos do site, calculados na build, numa lista com ordem, filtros, ficha e impacto. As preferências ficam gravadas em cada build.
- **Resistências protegidas:** mínimo próprio para fogo, frio, raio e caos em cada build, nas recomendações e na busca do site.
- **O que cada atributo rende**, em qualquer espaço, e a rara que valeria procurar.
- **Runas:** troca as runas de uma peça em uso só para ver a conta, com o ganho de cada uma por encaixe, e o que se ganha, se perde e fica igual em dano, defesas e resistências. As runas que já estão na peça copiada são reconhecidas pelas linhas dela, só quando os números fecham. As linhas Bonded só aparecem quando valem na build. O que cabe, o efeito e os limites vêm do Path of Building; a build só muda quando a pessoa manda.
- **Testar suportes:** em Habilidades, troca os suportes de qualquer habilidade, também das que vêm de peça ou passiva, só para ver a conta. O que combina, as famílias e o limite dos suportes de linhagem vêm do Path of Building. Quantos encaixes a gema tem no jogo a Forja não sabe: aceita até cinco e diz quando o teste usa mais do que a pessoa tem.
- **Modo simples e avançado**, no alto das telas de itens e em Ajustes.
- **Currency:** o preço de tudo o que se troca em pilha, por grupo, em Exalted, Chaos e Divine, com a mudança em 7 dias, o que cada item faz e favoritas. Atualizar agora usa as trocas publicadas pela GGG.
- **Genesis Tree:** a árvore da Breach desenhada como no jogo, em Mapas. A pessoa escolhe o que buscar (Exalted Orb, Catalysts, anéis, amuletos, cintos), e a tela numera os pontos e diz aonde ir para ganhar o próximo. O registro do jogo marca sozinho; um clique corrige.
- **Preços:** moedas, únicos, runas, essências e gemas brutas pelo poe.ninja; raros pela média dos preços da tela do mercado do jogo ou pelos anúncios copiados do site, com o mais barato e o valor do meio; busca no site oficial para qualquer categoria: armas, armaduras, joias, frascos, amuletos, gemas, waystones, tablets, relíquias, fragmentos, bases para craft.
- **Mercado oficial numa janela da Forja**, usada pela pessoa, com um botão que traz os anúncios da página; ou no navegador, em Ajustes.
- **Versão e atualização** no pé do menu e em Ajustes. Procura no GitHub do projeto (BUILD.md).
- **Imagens do jogo** em peças, habilidades, moedas, passivas e classes (IMAGENS.md).
- **Histórico** de peças comparadas, com favoritas.
- **No jogo:** painéis e teclas, com o F5 para o hideout (OVERLAY.md). Leitura do item em 10 idiomas, descobertos sozinhos. Os nomes dos itens podem aparecer em português ou inglês, separado do idioma da tela.

## Mudou em relação à 0.5

- Interface e painéis refeitos; teclas novas (F9 virou Ctrl+Shift+C).
- Saíram a leitura guiada passo a passo (Ctrl+F8) e registrar peça com Ctrl+C duplo: no lugar, a build entra e se atualiza pelo Path of Building ou poe.ninja, e "Usar na minha build" troca uma peça.
- O painel não fica preso a um item enquanto se compara outro.

## Genesis Tree: de onde vem cada parte

- Pontos, ligações e textos: `dados/mapas/genesis.json`, por `node ferramentas/gera-genesis.mjs <clone do exile.sh>`.
- Focos e ganho de pontos: `dados/mapas/genesis-focos.json`, escrito à mão. Cada foco enche a womb inteira, ponto por ponto (15 em Currency e Amulet, 10 em Ring e Belt), e o teste confere que o caminho não tem buraco. A escolha da ordem é nossa, a partir dos guias.
- Guias lidos em 27/12/2026: [Conquest Capped](https://conquestcapped.com/guides/path-of-exile-2/genesis-tree/) (quanto cada passo dá), [Metaroad](https://metaroad.gg/poe2/walkthroughs/poe2-genesis-tree-breach) (totais e ordem da missão) e [Raiddex](https://raiddex.com/en/path-of-exile-2/guides/genesis-tree) (custo no Atlas).
- Não se sabe em que ordem os pontos são liberados pelos Wombgifts: a tela avisa que podem estar apagados.
- Ícones pelo catálogo de imagens, como as outras passivas. Fundo, ramos e molduras são desenhados pela Forja, porque as molduras do jogo não estão em nenhuma das fontes usadas.
