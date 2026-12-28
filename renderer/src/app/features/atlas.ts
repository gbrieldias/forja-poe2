import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, untracked, viewChild, type OnDestroy } from '@angular/core';
import type { ArvoreAtlas, NoAtlas, RumoAtlas } from '../../../../shared/tipos';
import { Loja } from '../core/loja';
import { LojaMapas } from '../core/mapas';
import { Icone } from '../shared/icone';
import { SemRegistro } from './tempos';

interface Vista { u: number; x: number; y: number }
const RAIO = [46, 70, 100], PEGO = '#e3bd76', LIVRE = '#454954', RUMO = ['#75eda0', '#86b9f5'], AGORA = '#fff0cc';
const NOMES: Record<string, string> = { Main: 'Árvore principal', Incursion: 'Temple' };
const dobra = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** A árvore do Atlas desenhada como a do jogo, com o que já está pego e o caminho recomendado numerado. */
@Component({
  selector: 'f-atlas', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Icone, SemRegistro],
  template: `<div class="pag"><div class="topo"><div><h1>Atlas</h1><p>{{ frase() }}</p></div></div>
    <f-sem-registro />
    <div class="ferro"><input placeholder="Procurar no Atlas" aria-label="Procurar no Atlas" [value]="busca()" (input)="busca.set($any($event.target).value)">@if (busca().length > 1) { <span class="aux num">{{ acha().size }} encontradas</span> }
      <div class="grupo" role="group" aria-label="Parte do Atlas">@for (g of partes(); track g[0]) { <button [attr.aria-pressed]="parte() === g[0]" (click)="vai(g[0])">{{ g[1] }}</button> }</div>
      <button class="bt so" title="Afastar" aria-label="Afastar" (click)="zoom(1 / 1.3)"><f-icone n="minimiza" [t]="14" /></button><button class="bt so" title="Aproximar" aria-label="Aproximar" (click)="zoom(1.3)"><f-icone n="mais" [t]="14" /></button>
      <ul class="legenda"><li><i [style.background]="cores[0]"></i>já pegou</li><li><i [style.background]="cores[1]"></i>pegar a seguir</li><li><i [style.background]="cores[2]"></i>prioridade na liga</li></ul></div>
    <div class="corpo">
      <div class="tela" #caixa><canvas #cv (pointerdown)="pega($event)" (pointermove)="move($event)" (pointerup)="arrasto = null" (pointercancel)="arrasto = null" (pointerleave)="sobre.set(null)" (wheel)="roda($event)"></canvas>
        @if (!arv()) { <p class="fraco meio">Abrindo o Atlas…</p> }
        @if (sobre(); as n) { <div class="dica" [style.left.px]="dica().x" [style.top.px]="dica().y"><strong [class]="n.t === 2 ? 'especial' : 'ouro'">{{ n.nome }}</strong>@for (l of n.e; track $index) { <p>{{ l }}</p> }@if (n.op.length) { <p class="fraco">Escolha uma:</p>@for (l of n.op; track $index) { <p>• {{ l }}</p> } }@if (e()?.dicas?.[n.i]; as d) { <p class="ganho">{{ d }}</p> }<p class="aux">{{ diz(n) }}</p></div> }
      </div>
      @if (e(); as a) { <aside>
        <section class="quadro"><header><h2>{{ liga() || 'Árvore principal' }}</h2><span class="aux num">{{ conta().tem }} de {{ conta().de }} pontos</span></header>
          @if (lista()[0]; as r) { <div class="agora"><span class="etq">Pegue agora</span><strong>{{ r.clica }}</strong>
            @for (l of agora()?.e ?? []; track $index) { <p>{{ l }}</p> }
            @if (r.agora !== r.no) { <p class="fraco">É o caminho até {{ r.nome }}: {{ r.nos.length }} pontos no total.</p> }
            @if (r.opcao) { <p>{{ r.agora === r.no ? 'Escolha' : 'Lá, escolha' }}: <strong>{{ r.opcao }}</strong></p> }
            @if (r.porque) { <p class="fraco">{{ r.porque }}.</p> }@if (r.requisito) { <p class="alerta">Abre com: {{ r.requisito }}</p> }
            <div class="fila"><button class="bt" (click)="foca(r.agora)">Ver na árvore</button><button class="bt" (click)="marca([r.agora], true)">Já tenho</button></div></div> }
          @else { <p class="ganho">Tudo o que foi recomendado já está pego.</p> }</section>
        @if (parte()) { <section class="quadro"><details><summary>Você já tem {{ conta().tem }} {{ conta().tem === 1 ? 'ponto' : 'pontos' }}</summary>
          @if (tenho(); as t) { @if (!t.nomes.length && !t.pequenos) { <p class="fraco">Nenhum ponto desta árvore no registro do jogo. Se você já pegou algum, marque com Já tenho.</p> }
            <ul class="linhas tem">@for (n of t.nomes; track n.i) { <li><button (click)="foca(n.i)"><span>{{ n.nome }}</span></button><button class="leve so" title="Não tenho este ponto" [attr.aria-label]="'Não tenho ' + n.nome" (click)="marca([n.i], false)"><f-icone n="fecha" [t]="12" /></button></li> }</ul>
            @if (t.pequenos) { <p class="aux">{{ t.nomes.length ? 'E mais ' : '' }}{{ t.pequenos === 1 ? '1 ponto pequeno' : t.pequenos + ' pontos pequenos' }}.</p> } }</details></section> }
        @if (lista().length > 1) { <section class="quadro"><header><h2>Depois, nesta ordem</h2></header>
          @if (liga()) { <p class="aux">Se um ponto ainda estiver fechado no jogo, siga para o próximo.</p> }
          <ol class="linhas">@for (r of lista().slice(1); track r.no) { <li><button (click)="foca(r.no)"><b class="num" [style.background]="cores[r.lado]">{{ $index + 2 }}</b><span><strong>{{ r.nome }}</strong>@if (r.pt && r.pt !== r.nome) { <small>{{ r.pt }}</small> }@if (r.opcao) { <small>Escolha: {{ r.opcao }}</small> }<small class="fraco">{{ r.nos.length > 1 ? r.nos.length + ' pontos até ela. ' : '' }}{{ r.porque }}</small>@if (r.requisito) { <small class="alerta">Abre com: {{ r.requisito }}</small> }</span></button><button class="leve so" title="Já tenho este ponto e o caminho até ele" [attr.aria-label]="'Já tenho ' + r.nome" (click)="marca(r.nos, true)"><f-icone n="certo" [t]="14" /></button></li> }</ol></section> }
        @if (liga()) { @if (onde(); as o) { <section class="quadro"><header><h2>Onde ganhar pontos</h2></header><p>{{ o }}</p></section> } }
        @else { <section class="quadro"><header><h2>Árvores das ligas</h2></header><ul class="linhas">@for (l of ligas(); track l.grupo) { <li><button (click)="vai(l.grupo)"><span class="todo"><strong>{{ l.nome }}</strong><small class="fraco">{{ l.prox ? 'Pegue agora: ' + l.prox : 'Tudo pego' }}</small></span><span class="aux num">{{ l.tem }} de {{ l.de }}</span></button></li> }</ul></section> }
        @if (!liga() && a.mestre; as s) { <section class="quadro"><header><h2>Mestre: {{ s.nome }}</h2></header><p>{{ s.texto }}.</p></section> }
        @if (a.soltos.length) { <p class="aux">{{ a.soltos.length }} pontos não aparecem no registro, mas precisam estar pegos para os outros ligarem.</p> }
        <p class="aux">Pesquisado em {{ a.data }}, patch {{ a.patch }}.</p></aside> }
    </div></div>`,
  styles: `:host { display: block; height: 100%; } .pag { height: 100%; padding-bottom: 14px; } .ferro { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; } .legenda { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-left: auto; font-size: 13px; color: var(--fraco); li { display: flex; gap: 6px; align-items: center; } i { width: 10px; height: 10px; border-radius: 50%; } }
    .corpo { flex: 1; min-height: 0; display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr) 300px; } aside { .todo { flex: 1; } overflow: auto; display: grid; gap: 12px; align-content: start; button { display: flex; gap: 10px; width: 100%; padding: 4px; border: 0; border-radius: 4px; background: none; text-align: left; &:hover { background: var(--passa); } > b { flex: none; width: 22px; height: 22px; border-radius: 50%; color: #121418; display: grid; place-items: center; font-size: 12px; } } small { display: block; } }
    .agora { display: grid; gap: 5px; > strong { font-size: 17px; color: var(--titulo); } .etq { color: var(--ouro); font-size: 13px; font-weight: 600; } .fila { margin-top: 4px; } .bt { width: auto; padding: 3px 12px; } } li .leve { width: auto; flex: none; padding: 4px 6px; } .tem li { padding: 2px 0; }
    .tela { position: relative; min-height: 260px; border: 1px solid var(--linha); border-radius: var(--raio); background: var(--fundo-0); overflow: hidden; } canvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; touch-action: none; &:active { cursor: grabbing; } } .meio { position: absolute; inset: 45% 0 auto; text-align: center; }
    .dica { position: absolute; width: 320px; pointer-events: none; padding: 8px 12px; background: var(--elevado); border: 1px solid var(--linha-2); border-radius: var(--raio); display: grid; gap: 3px; }`,
})
export class Atlas implements OnDestroy {
  private readonly loja = inject(Loja);
  private readonly m = inject(LojaMapas);
  protected readonly cores = [PEGO, ...RUMO];
  protected readonly e = computed(() => this.m.e()?.atlas ?? null);
  protected readonly arv = signal<ArvoreAtlas | null>(null);
  protected readonly busca = signal('');
  protected readonly parte = signal('Main');
  protected readonly sobre = signal<NoAtlas | null>(null);
  protected readonly dica = signal({ x: 0, y: 0 });
  private readonly vista = signal<Vista | null>(null);
  private readonly tam = signal({ l: 0, a: 0 });
  private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  private readonly caixa = viewChild.required<ElementRef<HTMLElement>>('caixa');
  protected arrasto: { x: number; y: number } | null = null;
  private quadro = 0;
  private readonly ro = new ResizeObserver(() => { const r = this.caixa().nativeElement; this.tam.set({ l: r.clientWidth, a: r.clientHeight }); });
  protected readonly frase = computed(() => { const a = this.e(), c = this.conta(); return a ? `${c.tem} de ${c.de} pontos ${this.liga() ? `em ${this.liga()}` : 'na árvore principal'}. Arraste para mover e use a roda do mouse para aproximar.` : 'A árvore do jogo, com o caminho recomendado.'; });
  protected readonly partes = computed((): [string, string][] => [...new Set((this.arv()?.nos ?? []).map((n) => n.grupo))].sort((a, b) => Number(b === 'Main') - Number(a === 'Main') || a.localeCompare(b)).map((g): [string, string] => [g, NOMES[g] ?? g]).concat([['', 'Tudo']]));
  protected readonly acha = computed(() => { const q = dobra(this.busca().trim()); return new Set(q.length < 2 ? [] : (this.arv()?.nos ?? []).filter((n) => !n.inicio && dobra([n.nome, ...n.e, ...n.op].join(' ')).includes(q)).map((n) => n.i)); });
  private readonly pegos = computed(() => new Set(this.e()?.pegos ?? []));
  /** o que vem a seguir: de cada nó, o lado, e nos recomendados o número da lista */
  private readonly rumo = computed(() => { const r = new Map<number, { lado: 1 | 2; n: number }>(); this.lista().forEach((x, i) => x.nos.forEach((k) => r.set(k, { lado: x.lado, n: k === x.no ? i + 1 : 0 }))); return r; });
  /** a árvore de liga aberta, com o nome que aparece na tela; vazio na principal */
  protected readonly liga = computed(() => { const p = this.parte(); return !p || p === 'Main' ? '' : (NOMES[p] ?? p); });
  /** na principal, só os próximos; numa liga, a ordem inteira */
  protected readonly lista = computed((): RumoAtlas[] => { const l = this.liga(), r = (this.e()?.rumo ?? []).filter((x) => x.liga === l); return l ? r : r.slice(0, 6); });
  /** o ponto que se clica agora */
  protected readonly agora = computed(() => { const r = this.lista()[0]; return r ? (this.arv()?.nos[r.agora] ?? null) : null; });
  /** o que já está pego na árvore aberta: os de nome próprio e os marcados à mão, um a um, e quantos dos pequenos */
  protected readonly tenho = computed(() => { const p = this.pegos(), l = (this.arv()?.nos ?? []).filter((n) => !n.inicio && n.grupo === this.parte() && p.has(n.i)), meus = this.e()?.meus ?? [], nomes = l.filter((n) => n.t > 0 || meus.includes(n.i)).sort((a, b) => a.nome.localeCompare(b.nome)); return { nomes, pequenos: l.length - nomes.length }; });
  protected readonly conta = computed(() => { const a = this.e(); return (this.liga() ? a?.grupos[this.parte()] : a?.principal) ?? { tem: 0, de: 0 }; });
  protected readonly onde = computed(() => this.m.e()?.rota.ligas.find((x) => x.nome === this.liga())?.texto ?? '');
  protected readonly ligas = computed(() => this.partes().filter(([g]) => g && g !== 'Main').map(([grupo, nome]) => ({ grupo, nome, ...(this.e()?.grupos[grupo] ?? { tem: 0, de: 0 }), prox: this.e()?.rumo.find((x) => x.liga === nome)?.clica ?? '' })));
  constructor() {
    void this.loja.pede('mapas.arvore', null).then((a) => this.arv.set(a), (x: Error) => this.loja.diz(x.message, 'perda'));
    effect(() => { this.ro.observe(this.caixa().nativeElement); });
    effect(() => { if (this.arv() && this.tam().l && !untracked(this.vista)) untracked(() => this.vai('Main')); });
    effect(() => { const a = this.arv(), v = this.vista(), t = this.tam(), p = this.pegos(), r = this.rumo(), acha = this.acha(), s = this.sobre()?.i, ja = this.lista()[0]?.agora ?? -1; if (!a || !v || !t.l) return; cancelAnimationFrame(this.quadro); this.quadro = requestAnimationFrame(() => this.pinta(a, v, t, p, r, acha, ja, s)); });
  }
  ngOnDestroy(): void { this.ro.disconnect(); cancelAnimationFrame(this.quadro); }
  private pinta(a: ArvoreAtlas, v: Vista, t: { l: number; a: number }, pegos: Set<number>, rumo: Map<number, { lado: 1 | 2; n: number }>, acha: Set<number>, ja: number, sobre?: number): void {
    const k = this.cv().nativeElement, d = devicePixelRatio, l = Math.round(t.l * d), h = Math.round(t.a * d), x = k.getContext('2d')!;
    if (k.width !== l || k.height !== h) { k.width = l; k.height = h; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, l, h); x.setTransform(v.u * d, 0, 0, v.u * d, v.x * d, v.y * d);
    const cor = (i: number): string => (pegos.has(i) ? PEGO : rumo.has(i) ? RUMO[rumo.get(i)!.lado - 1] : LIVRE);
    for (const f of a.fios) {
      const p = a.nos[f[0]], q = a.nos[f[1]], tp = pegos.has(p.i), tq = pegos.has(q.i), r = (rumo.has(p.i) || tp) && (rumo.has(q.i) || tq);
      x.beginPath();
      if (f.length > 2) { const i = Math.atan2(p.y - f[3], p.x - f[2]), j = Math.atan2(q.y - f[3], q.x - f[2]), g = (((j - i) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); x.arc(f[2], f[3], Math.hypot(p.x - f[2], p.y - f[3]), i, j, g > Math.PI); } else { x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); }
      x.strokeStyle = tp && tq ? PEGO : r ? (rumo.get(p.i) ?? rumo.get(q.i))!.lado === 1 ? RUMO[0] : RUMO[1] : LIVRE; x.lineWidth = tp && tq ? 16 : r ? 14 : 9; x.stroke();
    }
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const n of a.nos) {
      const r = RAIO[n.t], c = cor(n.i), livre = c === LIVRE && !acha.has(n.i);
      if ((n.x + r) * v.u + v.x < 0 || (n.x - r) * v.u + v.x > t.l || (n.y + r) * v.u + v.y < 0 || (n.y - r) * v.u + v.y > t.a) continue;
      if (n.inicio) { x.beginPath(); x.arc(n.x, n.y, 110, 0, 7); x.fillStyle = '#1a1c21'; x.fill(); x.lineWidth = 12; x.strokeStyle = PEGO; x.stroke(); x.fillStyle = '#f2f0ec'; x.font = '600 60px Forja, sans-serif'; x.fillText(n.nome, n.x, n.y + 160); continue; }
      x.save(); x.beginPath(); x.arc(n.x, n.y, r, 0, 7); x.fillStyle = livre ? '#121418' : '#2a2822'; x.fill(); x.restore();
      x.beginPath(); x.arc(n.x, n.y, r, 0, 7); x.strokeStyle = acha.has(n.i) ? '#fff0cc' : n.i === sobre ? '#faf9f6' : c; x.lineWidth = acha.has(n.i) ? 26 : livre ? 9 : 15; x.stroke();
    }
    // o ponto que se clica agora, com um tamanho que se acha mesmo com a árvore inteira na tela
    const j = a.nos[ja];
    if (j) {
      const r = RAIO[j.t] + Math.max(26, 9 / v.u), f = Math.max(58, 13 / v.u);
      x.beginPath(); x.arc(j.x, j.y, r, 0, 7); x.strokeStyle = AGORA; x.lineWidth = Math.max(14, 3 / v.u); x.stroke();
      x.font = `700 ${f}px Forja, sans-serif`; x.lineWidth = f / 4; x.strokeStyle = '#121418'; x.strokeText('Agora', j.x, j.y - r - f * 0.8); x.fillStyle = AGORA; x.fillText('Agora', j.x, j.y - r - f * 0.8);
    }
    // os números por cima de todos os pontos: há vizinhos encostados
    for (const [i, { n: o }] of rumo) {
      if (!o) continue;
      const n = a.nos[i], q = RAIO[n.t] * 0.8;
      x.beginPath(); x.arc(n.x + q, n.y - q, 44, 0, 7); x.fillStyle = cor(i); x.fill(); x.fillStyle = '#121418'; x.font = '700 58px Forja, sans-serif'; x.fillText(String(o), n.x + q, n.y - q + 4);
    }
  }
  protected marca(nos: number[], tem: boolean): void { void this.loja.tenta('mapas.ponto', { nos, tem }); }
  protected vai(g: string): void {
    this.parte.set(g); this.caixa().nativeElement.nextElementSibling?.scrollTo(0, 0);
    const l = (this.arv()?.nos ?? []).filter((n) => !g || n.grupo === g), t = this.tam();
    if (!l.length || !t.l) return;
    const xs = l.map((n) => n.x), ys = l.map((n) => n.y), x0 = Math.min(...xs) - 200, x1 = Math.max(...xs) + 200, y0 = Math.min(...ys) - 200, y1 = Math.max(...ys) + 240, u = Math.min(t.l / (x1 - x0), t.a / (y1 - y0));
    this.vista.set({ u, x: t.l / 2 - ((x0 + x1) / 2) * u, y: t.a / 2 - ((y0 + y1) / 2) * u });
  }
  protected foca(i: number): void { const n = this.arv()?.nos[i], t = this.tam(), u = Math.max(0.3, this.vista()?.u ?? 0); if (n) { this.vista.set({ u, x: t.l / 2 - n.x * u, y: t.a / 2 - n.y * u }); this.mostra(n, t.l / 2, t.a / 2); } }
  protected zoom(f: number, x = this.tam().l / 2, y = this.tam().a / 2): void { const v = this.vista(); if (!v) return; const u = Math.min(1.2, Math.max(0.02, v.u * f)), k = u / v.u; this.vista.set({ u, x: x - (x - v.x) * k, y: y - (y - v.y) * k }); }
  protected roda(e: WheelEvent): void { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); }
  protected pega(e: PointerEvent): void { this.arrasto = { x: e.clientX, y: e.clientY }; (e.target as HTMLElement).setPointerCapture(e.pointerId); }
  protected move(e: PointerEvent): void {
    const v = this.vista(), a = this.arv();
    if (!v || !a) return;
    if (this.arrasto) { this.vista.set({ ...v, x: v.x + e.clientX - this.arrasto.x, y: v.y + e.clientY - this.arrasto.y }); this.arrasto = { x: e.clientX, y: e.clientY }; return; }
    const x = (e.offsetX - v.x) / v.u, y = (e.offsetY - v.y) / v.u, n = a.nos.find((q) => !q.inicio && Math.hypot(q.x - x, q.y - y) < RAIO[q.t] + 4 / v.u) ?? null;
    if (n) this.mostra(n, e.offsetX, e.offsetY); else this.sobre.set(null);
  }
  private mostra(n: NoAtlas, x: number, y: number): void {
    const a = 80 + [...n.e, ...n.op, this.e()?.dicas[n.i] ?? ''].reduce((s, t) => s + Math.ceil(t.length / 42) * 23, 0), t = this.tam();
    this.sobre.set(n); this.dica.set({ x: Math.max(6, Math.min(x + 16, t.l - 330)), y: Math.max(6, Math.min(y + 16, t.a - a)) });
  }
  protected diz(n: NoAtlas): string { const r = this.rumo().get(n.i); return this.e()?.soltos.includes(n.i) ? 'Pegou, pelo caminho até os outros' : this.e()?.meus.includes(n.i) ? 'Marcado por você' : this.pegos().has(n.i) ? 'Já pegou' : r ? (r.n ? `Número ${r.n} da lista` : 'No caminho do próximo ponto') : 'Ainda não pegou'; }
}
