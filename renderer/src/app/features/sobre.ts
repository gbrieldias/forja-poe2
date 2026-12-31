import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AVISO_GGG } from '../../../../shared/constantes';
import { Loja } from '../core/loja';
import { Logo } from '../shared/logo';

@Component({
  selector: 'f-sobre', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Logo],
  template: `<div class="pag estreita"><section class="quadro"><f-logo [a]="58" /><h1>Forja PoE2 {{ loja.e().versao }}</h1><p class="prosa fraco">{{ aviso }}</p><p class="prosa">Este programa não é feito nem aprovado pela Grinding Gear Games.</p><hr>
      <div class="dois"><div><h2>De onde vêm as contas</h2><p class="prosa">Todo dano é calculado neste PC pelo Path of Building{{ loja.e().motorVersao ? ' ' + loja.e().motorVersao!.pob : '' }}, projeto livre da comunidade. O que ele ainda não calcula, a Forja completa com conta própria, e a tela diz quando é dela.</p></div>
      <div><h2>O que ela não faz</h2><p class="prosa">Não lê a memória do jogo, não muda os arquivos dele, não joga nem compra por você e não pede a sua senha. Fotos da tela são descartadas depois de lidas.</p></div></div></section>
    <section class="quadro"><header><h2>Créditos</h2></header><ul class="linhas">@for (c of creditos; track c[0]) { <li><span class="cresce"><strong>{{ c[0] }}</strong><span class="aux">{{ c[1] }}</span></span><button class="leve" (click)="loja.tenta('abre', { url: c[2] })">Abrir</button></li> }</ul><p class="aux">Os textos completos das licenças vêm na pasta do programa.</p></section></div>`,
  styles: 'section { display: grid; gap: 10px; } .dois { display: grid; gap: 24px; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); } .cresce { display: grid; }',
})
export class Sobre {
  protected readonly loja = inject(Loja);
  protected readonly aviso = AVISO_GGG;
  protected readonly creditos = [
    ['Path of Building Community (PoE2)', 'Motor de cálculo e dados, licença MIT, e imagens da árvore passiva', 'https://pathofbuilding.community/'],
    ['Guia do Exilado', 'Referência técnica e partes de código, licença MIT', 'https://github.com/zahduk/guia-do-exilado'],
    ['Grinding Gear Games', 'Trocas de moedas do jogo, a API pública de onde saem as cotações', 'https://www.pathofexile.com/developer/docs/reference#currencyexchange'],
    ['poe.ninja', 'Preços de únicos e personagens públicos', 'https://poe.ninja/poe2/economy'],
    ['RePoE', 'Lista e imagens dos itens e gemas', 'https://repoe-fork.github.io/poe2/'],
    ['poe2db', 'Imagens das passivas e das classes', 'https://poe2db.tw/'],
    ['Lucide', 'Ícones da interface, licença ISC', 'https://github.com/lucide-icons/lucide'],
    ['Source Sans 3', 'Letra da interface, licença OFL 1.1', 'https://github.com/adobe-fonts/source-sans'],
  ];
}
