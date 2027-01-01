import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LojaFarming } from '../core/farming';
import { Abrindo } from '../shared/abrindo';
import { JornadaTela } from '../shared/jornada';
import { Rendimento } from '../shared/rendimento';

@Component({
  selector: 'f-passos-guia', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Abrindo, JornadaTela, Rendimento, RouterLink],
  template: `<div class="pag"><div class="topo"><div><h1>Passo a passo</h1><p>O andamento é guardado por personagem, liga e estratégia.</p></div><a class="bt" routerLink="/farm">Trocar de estratégia</a></div>
    @if (fa.passos(); as g) {
      @if (fa.aqui()) { <f-jornada /> } @else { <section class="quadro inicio"><h2>Nenhuma estratégia em andamento</h2><p>Escolha um farm e clique em "Começar". A Forja mostra um passo de cada vez, aqui e por cima do jogo.</p><a class="bt prim" routerLink="/farm">Escolher o farm</a></section> }
      <f-rendimento />
      <p class="aux">Escrito para o patch {{ g.patch }}, revisado em {{ data(g.revisado) }}. {{ fa.validade() }}</p>
    } @else { <f-abrindo [erro]="fa.falhou()" (denovo)="fa.traz()">Abrindo o passo a passo…</f-abrindo> }</div>`,
  styles: '.inicio { display: grid; gap: 10px; justify-items: start; max-width: 620px; }',
})
export class PassosGuia { protected readonly fa = inject(LojaFarming); protected data(d: string): string { return d.split('-').reverse().join('/'); } }
