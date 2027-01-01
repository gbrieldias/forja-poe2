import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CERTA, type EstadoNo, type FotoAtlas } from '../../../../shared/atlas-rota';
import { VISTA, type VistaNav } from '../../../../shared/estrategias';
import type { Plano, Rota } from '../../../../shared/navegador';
import { desenha, escala } from '../../../../shared/tracado';

const COR: Record<EstadoNo, string> = { feito: 'var(--ganho)', aberto: 'var(--info)', apagado: 'var(--fraco)', desconhecido: 'var(--alerta)' };
let vez = 0;
/**
 * A rota desenhada em cima do Atlas, no jogo ou na imagem parada. As linhas são as que o próprio Atlas mostra.
 * A forma diz o que é, e a cor só reforça: ponta de lança no próximo, disco na passagem, losango no que se procura, duas barras no que vale guardar.
 */
@Component({
  selector: 'f-rota-atlas', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg [attr.viewBox]="'0 0 ' + foto().l + ' ' + foto().a" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <radialGradient [attr.id]="u + 'h'"><stop offset="0" class="h0" /><stop offset=".55" class="h1" /><stop offset="1" class="h2" /></radialGradient>
      @for (t of d().trechos; track $index) { <linearGradient [attr.id]="u + 't' + $index" gradientUnits="userSpaceOnUse" [attr.x1]="t.grad[0][0]" [attr.y1]="t.grad[0][1]" [attr.x2]="t.grad[1][0]" [attr.y2]="t.grad[1][1]"><stop offset="0" class="g0" /><stop offset="1" class="g1" /></linearGradient> }
    </defs>
    @if (tudo()) {
      @for (e of foto().arestas; track $index) { <polyline class="viu" [class.nao]="e.nota < certa" [attr.points]="pontos(e.linha)" /> }
      @for (n of foto().nos; track $index) { <circle class="no" [attr.r]="11 * e()" [attr.cx]="n.x" [attr.cy]="n.y" [style.stroke]="cor[n.estado]" /> }
    }
    @for (o of d().outra; track $index) { <path class="outra" [attr.d]="o" [attr.stroke-width]="2.4 * d().k" [attr.stroke-dasharray]="7 * d().k + ' ' + 6 * d().k" /> }
    @for (t of d().trechos; track $index) {
      <g [attr.opacity]="t.opaco"><path class="sombra" [attr.d]="t.d" [attr.stroke-width]="t.grosso + 5 * d().k" />
        <path class="ouro" [attr.d]="t.d" [attr.stroke]="'url(#' + u + 't' + $index + ')'" [attr.stroke-width]="t.grosso" [attr.stroke-dasharray]="t.incerto ? 3 * d().k + ' ' + 9 * d().k : null" />
        @if (t.primeiro && !t.incerto) { <path class="luz" [attr.d]="t.d" [attr.stroke-width]="t.grosso * .32" /> }
        @for (p of t.pontas; track $index) { <path class="ponta" d="M-5.5 -6.5 L5 0 L-5.5 6.5 L-2.4 0 Z" [attr.transform]="'translate(' + p.x + ' ' + p.y + ') rotate(' + p.ang + ') scale(' + d().k + ')'" /> }</g>
    }
    @for (g of d().guardados; track g.no) { <g class="guarda" [attr.transform]="'translate(' + g.x + ' ' + g.y + ') scale(' + d().k + ')'"><circle r="17" /><path d="M-3.5 21 V31 M3.5 21 V31" /></g> }
    @for (m of d().marcas; track m.no) {
      <g><g [attr.opacity]="m.opaco" [attr.transform]="'translate(' + m.x + ' ' + m.y + ') scale(' + d().k + ')'">
        @switch (m.tipo) {
          @case ('proximo') { <circle class="halo" r="58" [attr.fill]="'url(#' + u + 'h)'" />
            <g class="arcos"><path class="sombra" stroke-width="6.5" [attr.d]="arcos" /><path class="arco" [attr.d]="arcos" /><path class="arco fino" d="M-36.5 0 A36.5 36.5 0 0 1 -31.6 -18.2 M36.5 0 A36.5 36.5 0 0 1 31.6 18.2" /></g> }
          @case ('passagem') { <circle class="disco" r="17.5" /> }
          @default { <path class="losango" d="M0 -25 L25 0 L0 25 L-25 0 Z" />@if (m.tipo === 'fim') { <path class="losango fora" d="M0 -32 L32 0 L0 32 L-32 0 Z" /> } }
        }
        <g [attr.transform]="'translate(' + m.selo[0] + ' ' + m.selo[1] + ')'">@if (m.tipo === 'alvo' || m.tipo === 'fim') { <path class="selo cheio" d="M0 -12.5 L12.5 0 L0 12.5 L-12.5 0 Z" /> } @else { <circle class="selo" r="9.5" /> }<text class="n" [class.escuro]="m.tipo === 'alvo' || m.tipo === 'fim'" y="4.2">{{ m.n }}</text></g></g>
        @if (m.rotulo; as r) { <text class="diz" [attr.x]="r.x" [attr.y]="r.y + 5 * d().k" [attr.text-anchor]="r.fim" [attr.font-size]="14.5 * d().k" [attr.stroke-width]="4.5 * d().k">{{ r.t }}</text> }</g>
    }
    @if (d().seta; as s) { <g class="seta" [attr.transform]="'translate(' + s.x + ' ' + s.y + ') rotate(' + s.giro + ') scale(' + d().k + ')'">
        <path class="contorno" d="M0 0 L-12.5 -26 L0 -19.5 L12.5 -26 Z M0 -29 L5.6 -37 L0 -50 L-5.6 -37 Z" />
        <path class="f1" d="M0 0 L-12.5 -26 L0 -19.5 Z" /><path class="f2" d="M0 0 L0 -19.5 L12.5 -26 Z" /><path class="f3" d="M0 -4 L-3.2 -17.6 L0 -19.5 L1.4 -16.6 Z" />
        <path class="f2" d="M0 -29 L5.6 -37 L0 -50 Z" /><path class="f1" d="M0 -29 L-5.6 -37 L0 -50 Z" /></g> }
    @if (d().borda; as b) { <g [attr.transform]="'translate(' + b.x + ' ' + b.y + ') rotate(' + b.ang + ') scale(' + d().k + ')'"><circle class="halo" r="58" [attr.fill]="'url(#' + u + 'h)'" /><path class="contorno" d="M30 0 L-10 -24 L0 0 L-10 24 Z M-14 -13 L-22 -18 L-15 0 L-22 18 L-14 13 L-8 0 Z" /><path class="f1" d="M30 0 L-10 -24 L0 0 Z" /><path class="f2" d="M30 0 L0 0 L-10 24 Z" /><path class="f2" d="M-14 -13 L-22 -18 L-15 0 L-22 18 L-14 13 L-8 0 Z" /></g>
      <text class="diz" [attr.x]="b.tx" [attr.y]="b.ty" [attr.text-anchor]="b.fim" [attr.font-size]="16 * d().k" [attr.stroke-width]="4.5 * d().k">Próximo mapa, fora da tela</text> }
    @if (sel() != null && foto().nos[sel()!]; as n) { <circle class="sel" [attr.r]="30 * e()" [attr.cx]="n.x" [attr.cy]="n.y" /> }
    @if (clica()) { @for (n of foto().nos; track $index) { <circle class="toque" [attr.r]="24 * e()" [attr.cx]="n.x" [attr.cy]="n.y" (click)="escolhe.emit($index)" /> } }
  </svg>`,
  styles: `:host, svg { position: absolute; inset: 0; width: 100%; height: 100%; } path, polyline { fill: none; stroke-linecap: round; stroke-linejoin: round; }
    .h0 { stop-color: var(--ouro-claro); stop-opacity: 0; } .h1 { stop-color: var(--ouro); stop-opacity: .3; } .h2 { stop-color: var(--ouro-escuro); stop-opacity: 0; } .g0 { stop-color: var(--ouro-escuro); } .g1 { stop-color: var(--ouro-claro); }
    .sombra { stroke: rgb(17 18 20 / .8); } .luz { stroke: #fff6dc; opacity: .85; } .ponta { fill: var(--ouro-claro); stroke: #111214; stroke-width: 1.6; paint-order: stroke; }
    .outra { stroke: #b9ad94; opacity: .62; } .guarda { opacity: .85; circle { fill: none; stroke: #b9ad94; stroke-width: 1.6; stroke-dasharray: 3 4; } path { stroke: #e9e1d2; stroke-width: 3; paint-order: stroke; filter: drop-shadow(0 0 1.5px #111214); } }
    .arco { stroke: var(--ouro-claro); stroke-width: 3; } .fino { stroke: var(--ouro); stroke-width: 1.5; } .disco { fill: none; stroke: var(--ouro-medio); stroke-width: 2; } .losango { stroke: var(--ouro); stroke-width: 2.4; } .fora { stroke: var(--ouro-escuro); stroke-width: 1.5; }
    .selo { fill: #1b1c20; stroke: var(--ouro-medio); stroke-width: 1.5; } .cheio { fill: var(--ouro); stroke: #111214; } .n { text-anchor: middle; font-size: 12px; font-weight: 700; fill: var(--ouro-claro); } .escuro { fill: var(--sobre-ouro); }
    .diz { font-weight: 600; fill: #e9e1d2; stroke: rgb(17 18 20 / .9); paint-order: stroke; stroke-linejoin: round; }
    .contorno { stroke: #111214; stroke-width: 5; fill: #111214; } .f1 { fill: #f5d995; } .f2 { fill: #b68a45; } .f3 { fill: #fffaf0; opacity: .85; }
    .viu { stroke: var(--info); stroke-width: 2; opacity: .75; } .nao { stroke: var(--perda); stroke-dasharray: 4 6; opacity: .55; } .no { fill: none; stroke-width: 3; }
    .sel { fill: none; stroke: #fff; stroke-width: 2; stroke-dasharray: 6 5; } .toque { fill: transparent; cursor: pointer; &:hover { fill: rgb(227 189 118 / .22); } }
    :host-context(html.anima) .halo { animation: respira 3.6s ease-in-out infinite; } @keyframes respira { 50% { opacity: .45; } } @media (prefers-reduced-motion: reduce) { .halo { animation: none !important; } }`,
})
export class RotaAtlas {
  readonly foto = input.required<FotoAtlas>(); readonly plano = input.required<Plano>();
  readonly vista = input<VistaNav>(VISTA);
  /** tudo o que foi reconhecido, para conferir a leitura */
  readonly tudo = input(false); readonly clica = input(false); readonly sel = input<number | null>(null);
  /** a rota inteira, em qualquer modo; na Forja, as marcas são maiores porque a imagem encolhe */
  readonly inteira = input(false); readonly vezes = input(1); readonly outra = input<Rota | null>(null); readonly quadro = input<{ x: number; y: number; l: number; a: number } | null>(null);
  /** mapas fora desta tela, e o lado em que fica o próximo */ readonly fora = input<Map<number, number> | null>(null); readonly ang = input<number | null>(null);
  readonly escolhe = output<number>();
  protected readonly u = 'ra' + ++vez; protected readonly certa = CERTA; protected readonly cor = COR;
  /** Dois arcos que não se fecham: o mapa e os ícones dele continuam à vista. */
  protected readonly arcos = 'M-20.4 -20.4 A28.8 28.8 0 0 0 -20.4 20.4 M20.4 -20.4 A28.8 28.8 0 0 1 20.4 20.4';
  protected readonly e = computed(() => escala(this.foto(), this.vezes()));
  protected readonly d = computed(() => desenha(this.foto(), this.plano(), this.vista(), { vezes: this.vezes(), tudo: this.inteira(), outra: this.outra(), quadro: this.quadro(), fora: this.fora(), ang: this.ang() }));
  protected pontos(l: [number, number][]): string { return l.map((p) => p.map(Math.round).join(',')).join(' '); }
}
