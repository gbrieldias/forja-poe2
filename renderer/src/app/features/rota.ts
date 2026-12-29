import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Loja } from '../core/loja';
import { LojaMapas } from '../core/mapas';
import { SemRegistro } from './tempos';

/** Onde cada parada fica no desenho: a missão sobe do primeiro mapa até a Origin Tower, com um lado oeste e um leste. */
const POS: Record<string, [number, number]> = { torre: [200, 520], entrada: [200, 440], gw: [85, 385], ge: [315, 385], cw: [85, 280], ce: [315, 280], ash: [200, 225], ph: [100, 140], mh: [300, 140], div: [200, 60], mestres: [78, 60], conq: [322, 60] };
@Component({
  selector: 'f-rota', changeDetection: ChangeDetectionStrategy.OnPush, imports: [SemRegistro, RouterLink],
  template: `<div class="pag"><div class="topo"><div><h1>Rota do Atlas</h1><p>As paradas da missão, na ordem que rende mais pontos. O registro do jogo marca sozinho, e um clique corrige.</p></div></div>
    <f-sem-registro />
    @if (m.e()?.rota; as r) {
      <div class="duas">
        <section class="quadro"><header><h2>Missão do Atlas</h2><a class="bt" routerLink="/atlas">{{ r.gastos }} de {{ r.total }} pontos vistos</a></header>
          <svg viewBox="0 0 400 570" role="group" aria-label="Paradas da missão">
            @for (f of fios(); track $index) { <path [attr.d]="f.d" [class.feito]="f.feito" /> }
            @for (p of r.paradas; track p.id) { @if (pos[p.id]; as c) { <g role="button" tabindex="0" [attr.aria-label]="p.nome + (p.feita ? ', feita' : ', falta')" [class.feita]="p.feita" [class.prox]="p.id === r.proxima" [class.on]="p.id === aberta()" (click)="aberta.set(p.id)" (keydown.enter)="aberta.set(p.id)" (keydown.space)="$event.preventDefault(); aberta.set(p.id)">
              <circle [attr.cx]="c[0]" [attr.cy]="c[1]" r="19" /><text [attr.x]="c[0]" [attr.y]="c[1] + 5" class="n">{{ p.feita ? '✓' : $index + 1 }}</text><text [attr.x]="c[0]" [attr.y]="c[1] + 36">{{ p.nome }}</text></g> } }
          </svg></section>
        <div class="dir">
          @if (parada(); as p) { <section class="quadro" [class.destaque]="p.id === r.proxima"><header><h2>{{ p.nome }}</h2>@if (p.pt && p.pt !== p.nome) { <span class="aux">{{ p.pt }}</span> }@if (p.id === r.proxima) { <span class="chip">Próxima parada</span> }<button class="bt" [class.prim]="!p.feita" (click)="marca(p.id)">{{ p.feita ? 'Ainda não fiz' : 'Marcar como feita' }}</button></header>
            <p>{{ p.texto }}</p><p class="fraco">{{ p.mao ? 'O registro do jogo não mostra esta: marque quando fizer.' : p.tier ? 'Waystone T' + p.tier + ' ou maior.' : 'Não precisa de Waystone.' }}</p>@if (p.como) { <p class="ganho">{{ p.como }}.</p> }@else if (falta().length) { <p class="alerta">Antes desta: {{ falta().join(' e ') }}.</p> }</section> }
          <section class="quadro"><header><h2>O que fazer primeiro</h2></header><ol class="linhas">@for (t of r.prioridades; track $index) { <li><b class="ouro num">{{ $index + 1 }}</b><span>{{ t }}</span></li> }</ol></section>
          @if (r.avisos.length) { <section class="quadro"><header><h2>Cuidados</h2></header><ul class="linhas">@for (t of r.avisos; track $index) { <li>{{ t }}</li> }</ul></section> }
          <section class="quadro"><header><h2>Pontos das ligas</h2><span class="aux">cada uma tem a árvore dela</span></header><ul class="linhas ligas">@for (l of r.ligas; track l.nome) { <li><strong>{{ l.nome }}</strong><span class="num" [class.ganho]="l.tem === l.de">{{ l.tem }} de {{ l.de }}</span><i><b [style.width.%]="l.tem / l.de * 100"></b></i><p class="fraco">{{ l.texto }}</p></li> }</ul></section>
        </div>
      </div>
      <p class="aux">Rota pesquisada para o patch {{ r.patch }}. O registro não diz se um mapa foi completado: a Forja conta como feito quando você sai sem morrer e abre outro.</p>
    }</div>`,
  styles: `.duas { display: grid; gap: 12px; align-items: start; grid-template-columns: minmax(0, 1fr); } @media (min-width: 1000px) { .duas { grid-template-columns: minmax(360px, 480px) minmax(0, 1fr); } } .dir { display: grid; gap: 12px; }
    svg { display: block; width: 100%; max-width: 520px; margin: auto; } path { fill: none; stroke: var(--linha-2); stroke-width: 3; &.feito { stroke: var(--ganho); } }
    g { cursor: pointer; outline: 0; circle { fill: var(--elevado); stroke: var(--linha-2); stroke-width: 2; } text { fill: var(--texto-2); font-size: 13px; text-anchor: middle; paint-order: stroke; stroke: var(--painel); stroke-width: 4px; } .n { font-weight: 600; stroke: none; }
      &:hover circle { fill: var(--passa); } &.feita circle { stroke: var(--ganho); fill: #1c2b22; } &.feita .n { fill: var(--ganho); } &.prox circle { stroke: var(--ouro); stroke-width: 3; fill: var(--marcado); } &.prox text { fill: var(--ouro-claro); } &.on circle, &:focus-visible circle { stroke-width: 5; } }
    .destaque { border-color: var(--ouro-escuro); } .quadro p + p { margin-top: 6px; } .ligas li { display: grid; grid-template-columns: 1fr auto; gap: 3px 10px; p { grid-column: 1 / -1; } i { grid-column: 1 / -1; height: 5px; border-radius: 3px; background: var(--campo); overflow: hidden; b { display: block; height: 100%; background: var(--ouro); } } }`,
})
export class Rota {
  private readonly loja = inject(Loja);
  protected readonly m = inject(LojaMapas);
  protected readonly pos = POS;
  private readonly proxima = computed(() => this.m.e()?.rota.proxima ?? '');
  protected readonly aberta = linkedSignal(() => this.proxima());
  protected readonly parada = computed(() => this.m.e()?.rota.paradas.find((p) => p.id === this.aberta()) ?? null);
  protected readonly falta = computed(() => { const ps = this.m.e()?.rota.paradas ?? []; return (this.parada()?.antes ?? []).flatMap((id) => { const p = ps.find((x) => x.id === id); return p && !p.feita ? [p.nome] : []; }); });
  protected readonly fios = computed(() => (this.m.e()?.rota.paradas ?? []).flatMap((p) => p.antes.flatMap((a) => { const x = POS[a], y = POS[p.id]; return x && y ? [{ d: `M${x.join()}L${y.join()}`, feito: p.feita }] : []; })));
  protected marca(id: string): void { void this.loja.tenta('mapas.marca', { id }); }
}
