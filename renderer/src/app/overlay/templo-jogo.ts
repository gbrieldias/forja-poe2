import { ChangeDetectionStrategy, Component, computed, HostListener, inject, signal } from '@angular/core';
import type { MarcasTemplo } from '../../../../shared/tipos';
import { aparencia } from '../core/aparencia';
import { daCarta } from '../../../../shared/templo';
import { Loja } from '../core/loja';
import { urlSala } from '../shared/arte';
import { tracoPath } from '../shared/carta-templo';

/** Os números em cima do console do Vaal Temple: o mesmo na carta e na casa em que ela vai. Nada aqui recebe o mouse. */
@Component({
  selector: 'f-templo-jogo', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (m(); as m) {
    <svg [attr.viewBox]="'0 0 ' + m.l + ' ' + m.a" preserveAspectRatio="none" aria-hidden="true">
      @for (p of passos(); track p.n) {
        <g [attr.transform]="lugar(p.x, p.y)"><path d="M0 -42 49 0 0 42 -49 0Z" />@if (p.traco) { <path class="traco" [attr.d]="p.traco" transform="scale(1.17 1)" /><text y="12">{{ p.n }}</text> } @else if (arte()) { <image [attr.href]="p.arte" x="-7" y="-20" width="40" height="40" /><text x="-19" y="12">{{ p.n }}</text> } @else { <text y="12">{{ p.n }}</text> }</g>
        @if (!m.mexeu) { <g class="mao" [attr.transform]="lugar(coluna * m.k + 90 * m.k, p.carta)"><circle r="19" /><text y="8">{{ p.n }}</text></g> }
      }
      @for (s of m.mexeu ? [] : m.sobram; track $index) { <g class="mao nao" [attr.transform]="lugar(coluna * m.k + 90 * m.k, s.carta)"><circle r="19" /><path d="M-6 -6 6 6M6 -6 -6 6" /></g> }
    </svg>
    <section [style.zoom]="z()"><h2>{{ m.passos.length ? 'Coloque nesta ordem' : 'Nenhuma carta ajuda agora' }}</h2>
      <ol>@for (p of m.passos; track p.n) { <li><b>{{ p.n }}</b><div><strong>{{ p.nome }}</strong><small>{{ p.porque }}</small></div></li> }</ol>
      @if (m.sobram.length) { <p>Deixe de fora: {{ sobra() }}.</p> }
      @if (m.duvidas.length) { <p class="alerta">Não reconhecido: {{ m.duvidas.join(', ') }}.</p> }
      <p>Objetivo: {{ m.objetivo }}. @if (tecla()) { {{ tecla() }} fecha; de novo, lê outra vez. }</p></section> }`,
  styles: `:host { position: fixed; inset: 0; pointer-events: none; } svg { position: absolute; inset: 0; width: 100%; height: 100%; }
    image { mix-blend-mode: screen; } path { fill: rgb(20 18 14 / .92); stroke: var(--ouro-claro); stroke-width: 3; } circle { fill: var(--ouro); stroke: #17120b; stroke-width: 2; }
    text { text-anchor: middle; font-size: 34px; font-weight: 800; fill: #fff; stroke: #0b0c0f; stroke-width: 6px; paint-order: stroke; } .traco { fill: none; stroke: var(--ouro-fundo); stroke-width: 12; stroke-linecap: round; } .mao text { font-size: 23px; fill: var(--sobre-ouro); stroke: none; } .nao circle { fill: #33363e; } .nao path { stroke: #c1c3ca; }
    section { position: absolute; right: 14px; bottom: 300px; width: 330px; padding: 10px 14px; background: rgb(18 20 25 / .93); border: 1px solid var(--borda-ouro); border-radius: 12px; } h2 { font-size: 15px; margin: 0 0 6px; }
    ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; } li { display: flex; gap: 9px; } b { flex: none; width: 22px; height: 22px; border-radius: 50%; background: var(--ouro); color: var(--sobre-ouro); display: grid; place-items: center; font-size: 13px; } strong { color: var(--titulo); } small { display: block; color: var(--texto-2); font-size: 12.5px; line-height: 1.35; } p { margin: 7px 0 0; font-size: 12.5px; color: var(--fraco); } .alerta { color: var(--alerta); }`,
})
export class TemploJogo {
  private readonly loja = inject(Loja);
  /** o centro da coluna das cartas, numa tela de 1080 de altura */
  protected readonly coluna = 281.5;
  protected readonly m = signal<MarcasTemplo | null>(null);
  private readonly alt = signal(innerHeight);
  protected readonly z = computed(() => this.alt() / 1080);
  protected readonly arte = computed(() => this.loja.pronto() && this.loja.aj().imagens);
  protected readonly passos = computed(() => this.m()!.passos.map((p) => { const c = daCarta(p.id); return { ...p, traco: c.s === 'path' ? tracoPath(c.p, 19) : '', arte: urlSala(c.s) }; }));
  protected readonly sobra = computed(() => this.m()!.sobram.map((s) => s.nome).join(', '));
  protected readonly tecla = computed(() => (this.loja.pronto() ? this.loja.aj().teclas.templo : ''));
  constructor() {
    document.documentElement.classList.add('vidro');
    aparencia('');
    window.forja.ouve('marcas', (m) => this.m.set(m));
    void this.loja.pede('templo.marcas', null).then((m) => { if (m) this.m.set(m); });
  }
  @HostListener('window:resize') protected mudou(): void { this.alt.set(innerHeight); }
  protected lugar(x: number, y: number): string { return `translate(${x} ${y}) scale(${this.m()!.k})`; }
}
