import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { noChao, type Lugar } from '../../../../shared/atlas-junto';
import { CERTA, type FotoAtlas } from '../../../../shared/atlas-rota';
import type { Plano, Rota } from '../../../../shared/navegador';
import { RotaAtlas } from './rota-atlas';

const MARGEM = 90;
/** Todas as leituras do Atlas num desenho só, visto de cima. Nada aqui foi deduzido: cada mapa e cada linha apareceu em uma foto. */
@Component({
  selector: 'f-atlas-inteiro', changeDetection: ChangeDetectionStrategy.OnPush, imports: [RotaAtlas],
  template: `<div class="rola"><div class="chao" [style.min-width.px]="m().l * .4" [style.max-width.px]="(700 * m().l) / m().a" [style.aspect-ratio]="m().l + ' / ' + m().a">
    <svg [attr.viewBox]="'0 0 ' + m().l + ' ' + m().a" aria-hidden="true">
      <polygon class="tela" [attr.points]="tela()" />
      @for (e of m().arestas; track $index) { @if (e.nota >= certa) { <polyline [attr.points]="pontos(e.linha)" /> } }
      @for (n of m().nos; track $index) { <g [attr.transform]="'translate(' + n.x + ' ' + n.y + ')'">
        @switch (n.estado) { @case ('feito') { <circle class="feito" r="8" /> } @case ('aberto') { <circle class="aberto" r="10" /><circle class="ponto" r="3.5" /> } @case ('apagado') { <circle class="apagado" r="7" /> } @default { <path class="nao" d="M-6 -6 L6 6 M6 -6 L-6 6" /> } }
        @if (n.icones.length) { <path class="tem" d="M0 -25 L6 -19 L0 -13 L-6 -19 Z" /> }</g> }
    </svg>
    <f-rota-atlas [foto]="m()" [plano]="p()" [inteira]="true" [vezes]="vezes()" [outra]="outra()" [clica]="true" [sel]="sel()" (escolhe)="escolhe.emit($event)" />
  </div></div>
  <p class="aux leg"><span><i class="l1"></i>Concluído</span><span><i class="l2"></i>Disponível</span><span><i class="l3"></i>Ainda fechado</span><span><i class="l4"></i>Com mecânica, chefe ou ícone dourado</span><span><i class="l5"></i>A tela da última leitura</span></p>`,
  styles: `:host { display: grid; gap: 7px; } .rola { overflow: auto; max-height: 720px; background: var(--campo); border-radius: var(--raio); } .chao { position: relative; width: 100%; margin: 0 auto; } svg { position: absolute; inset: 0; width: 100%; height: 100%; }
    polyline { fill: none; stroke: var(--linha-3); stroke-width: 2.5; } .tela { fill: rgb(227 189 118 / .05); stroke: var(--ouro-escuro); stroke-width: 2; stroke-dasharray: 10 8; }
    .feito { fill: var(--ganho); opacity: .6; } .aberto { fill: none; stroke: var(--info); stroke-width: 2.6; } .ponto { fill: var(--info); } .apagado { fill: none; stroke: var(--fraco); stroke-width: 1.8; } .nao { stroke: var(--alerta); stroke-width: 2.4; } .tem { fill: var(--ouro-medio); }
    .leg { display: flex; flex-wrap: wrap; gap: 4px 16px; span { display: inline-flex; align-items: center; gap: 6px; } i { width: 10px; height: 10px; border-radius: 50%; } .l1 { background: var(--ganho); opacity: .6; } .l2 { border: 2px solid var(--info); } .l3 { border: 1.5px solid var(--fraco); } .l4 { border-radius: 1px; transform: rotate(45deg); width: 8px; height: 8px; background: var(--ouro-medio); } .l5 { border-radius: 2px; width: 14px; border: 1.5px dashed var(--ouro-escuro); } }`,
})
export class AtlasInteiro {
  /** no chão do Atlas, como a rota foi pensada */
  readonly chao = input.required<FotoAtlas>(); readonly plano = input.required<Plano>(); readonly lugar = input.required<Lugar>();
  readonly outra = input<Rota | null>(null); readonly sel = input<number | null>(null); readonly escolhe = output<number>();
  protected readonly certa = CERTA;
  private readonly canto = computed(() => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const n of this.chao().nos) { x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x); y1 = Math.max(y1, n.y); } return { x: x0 - MARGEM, y: y0 - MARGEM, l: x1 - x0 + 2 * MARGEM, a: y1 - y0 + 2 * MARGEM }; });
  private linha(l: [number, number][]): [number, number][] { const c = this.canto(); return l.map(([x, y]) => [x - c.x, y - c.y]); }
  private rota(r: Rota): Rota { return { ...r, trechos: r.trechos.map((t) => ({ ...t, linha: this.linha(t.linha) })) }; }
  protected readonly m = computed((): FotoAtlas => { const c = this.canto(), f = this.chao(); return { ...f, l: c.l, a: c.a, nos: f.nos.map((n) => ({ ...n, x: n.x - c.x, y: n.y - c.y })), arestas: f.arestas.map((e) => ({ ...e, linha: this.linha(e.linha) })) }; });
  protected readonly p = computed((): Plano => ({ ...this.plano(), rota: this.rota(this.plano().rota), outras: [] }));
  // a marca acompanha a distância entre os mapas, e não a altura do desenho
  protected readonly vezes = computed(() => (1080 / this.m().a) * Math.max(1, Math.min(1.9, this.m().l / 1500)));
  protected readonly tela = computed(() => { const q = this.lugar(); return this.pontos(this.linha(([[0, 0], [q.l, 0], [q.l, 1080], [0, 1080]] as [number, number][]).map(([x, y]) => { const [a, b] = noChao(q.l, x, y); return [a + q.dx, b + q.dy]; }))); });
  protected pontos(l: [number, number][]): string { return l.map((p) => p.map(Math.round).join(',')).join(' '); }
}
