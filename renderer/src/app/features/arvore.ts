import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, linkedSignal, signal, untracked, viewChild, type OnDestroy } from '@angular/core';
import type { Conjunto, DadosArvore, NoArvore } from '../../../../shared/tipos';
import { Loja } from '../core/loja';
import { Arte, urlPassiva } from '../shared/arte';
import { Icone } from '../shared/icone';
import { pedeExtras } from '../shared/extras';
import { ArteArvore, CORES_CONJUNTO, montaPoe, pintaPoe, type CenarioPoe } from '../shared/arvore-poe';
import { CORES, enquadra, ESPECIAL, monta, pinta, raio, visivel, type Vista } from '../shared/desenho-arvore';
import { Falta, SeletorFase } from '../shared/pecas';
import { conta, dobra } from '../../../../shared/texto';
import { Abrindo } from '../shared/abrindo';

/** Fica como a pessoa deixou enquanto o programa está aberto. */
let comparava = false;
@Component({
  selector: 'f-vista-arvore', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Abrindo, Arte, Icone],
  template: `
    <div class="ferro">
      <input placeholder="Procurar passiva" aria-label="Procurar passiva" [value]="busca()" (input)="busca.set($any($event.target).value)">
      @if (busca().length > 1) { <span class="aux num">{{ conta(acha().size, 'encontrada', 'encontradas') }}</span> }
      <button class="bt" [attr.aria-pressed]="asc()" (click)="troca()">Ascendência</button><button class="bt" (click)="asc.set(false); centra()">Enquadrar</button>
      @if (arte() && temRef() && temMinha() && !mini()) { <button class="bt" [attr.aria-pressed]="compara()" (click)="mudaCompara()">Comparar com o guia</button> }
      @if (podeEditar()) { <button class="bt" [class.prim]="editando()" [attr.aria-pressed]="editando()" (click)="editando.set(!editando())"><f-icone n="lapis" [t]="14" />{{ editando() ? 'Editando' : 'Editar' }}</button>
        @if (editando()) { <select aria-label="Marcar para qual conjunto de armas" (change)="conjunto.set($any(+$any($event.target).value))"><option value="0">Para qualquer arma</option><option value="1">Só no conjunto 1</option><option value="2">Só no conjunto 2</option>@if (extras()?.saldo?.conjuntos === 3) { <option value="3">Só no conjunto 3</option> }</select><button class="bt" [disabled]="!loja.e().perfil!.mudancas.length" (click)="desfaz()"><f-icone n="desfaz" [t]="14" />Desfazer</button> } }
      <button class="bt so" title="Afastar" aria-label="Afastar" (click)="zoom(1 / 1.3)"><f-icone n="minimiza" [t]="14" /></button><button class="bt so" title="Aproximar" aria-label="Aproximar" (click)="zoom(1.3)"><f-icone n="mais" [t]="14" /></button>
      <ul class="legenda">@if (arte() && !compara()) { @if (comConjunto()) { <li><i [style.background]="corConjunto[1]"></i>só no conjunto 1</li><li><i [style.background]="corConjunto[2]"></i>só no conjunto 2</li>@if (extras()?.saldo?.conjuntos === 3) { <li><i [style.background]="corConjunto[3]"></i>só no conjunto 3</li> } } } @else { @if (temRef()) { @if (temMinha()) { <li><i [style.background]="cor.falta"></i>pegar</li><li><i [style.background]="cor.igual"></i>já tem</li><li><i [style.background]="cor.sobra"></i>só na sua</li> } @else { <li><i [style.background]="cor.falta"></i>referência</li> } @if (outras().length) { <li><i [style.background]="cor.outra"></i>outras fases do guia</li> } } @else { <li><i [style.background]="cor.igual"></i>sua build</li> }@if (!arte()) { <li><i [style.background]="especial"></i>chave, joia ou ascendência</li> } }</ul>
    </div>
    <div class="tela" #caixa><canvas #cv (pointerdown)="pega($event)" (pointermove)="move($event)" [class.clica]="editando()" (pointerup)="solta($event)" (pointercancel)="arrasto = null" (pointerleave)="sai()" (wheel)="roda($event)"></canvas>
      @if (!dados()) { <f-abrindo class="meio" [erro]="falhou()" (denovo)="traz()">Abrindo a árvore…</f-abrindo> }
      @if (nota(); as t) { <p class="faixa nota">{{ t }}</p> }
      @if (sobre(); as n) { <div class="dica" [style.left.px]="dica().x" [style.top.px]="dica().y"><header>@if (n.g != null) { <f-arte [passiva]="n.i" [t]="40" /> }<strong [class]="n.t === 'chave' || n.t === 'joia' ? 'especial' : 'ouro'">{{ n.p || n.n }}</strong></header>@for (e of n.e; track $index) { <p>{{ e }}</p> }<p class="aux">{{ diz(n) }}</p></div> }
    </div>`,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 0; flex: 1; gap: 10px; } .ferro {  display: flex; flex-wrap: wrap; gap: 8px; align-items: center; } .legenda { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-left: auto; font-size: 13px; color: var(--fraco); li { display: flex; gap: 6px; align-items: center; } i { width: 10px; height: 10px; border-radius: 50%; } }
    .tela { position: relative; flex: 1; min-height: 260px; border: 1px solid var(--linha); border-radius: var(--raio); background: var(--fundo-0); overflow: hidden; } canvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; touch-action: none; &:active { cursor: grabbing; } &.clica { cursor: crosshair; } } .meio { position: absolute; inset: 45% 0 auto; text-align: center; } .nota { position: absolute; left: 10px; bottom: 10px; max-width: 60ch; }
    .dica { position: absolute; max-width: 320px; pointer-events: none; padding: 8px 12px; background: var(--elevado); border: 1px solid var(--linha-2); border-radius: var(--raio); display: grid; gap: 3px; header { display: flex; align-items: center; gap: 10px; margin-bottom: 2px; } }`,
})
export class VistaArvore implements OnDestroy {
  protected readonly loja = inject(Loja);
  protected readonly conta = conta;
  readonly mini = input(false);
  readonly edita = input(false);
  protected readonly podeEditar = computed(() => !this.mini() && !!this.loja.e().perfil?.jogo);
  protected readonly editando = linkedSignal(() => this.edita() && this.podeEditar());
  protected readonly conjunto = signal<Conjunto>(0);
  /** o registro mostra estes pontos, mas eles ainda não ligam na árvore */
  protected readonly extras = pedeExtras(this.loja);
  protected readonly cor = CORES;
  protected readonly especial = ESPECIAL;
  protected readonly dados = signal<DadosArvore | null>(null);
  protected readonly busca = signal('');
  protected readonly asc = signal(false);
  /** as imagens da árvore do jogo; sem elas, vale o desenho simples */
  protected readonly arte = signal<ArteArvore | null>(null);
  protected readonly trazendo = signal(false);
  private readonly querComparar = signal(comparava);
  protected readonly compara = computed(() => this.temRef() && this.temMinha() && (this.mini() || this.querComparar()));
  protected readonly corConjunto = CORES_CONJUNTO;
  protected readonly comConjunto = computed(() => { const p = (this.loja.e().minha ?? this.loja.fase())?.passivas; return !!(p?.set1.length || p?.set2.length || this.loja.e().perfil?.jogo?.set3?.length); });
  protected readonly sobre = signal<NoArvore | null>(null);
  protected readonly dica = signal({ x: 0, y: 0 });
  private readonly vista = signal<Vista | null>(null);
  private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  private readonly caixa = viewChild.required<ElementRef<HTMLElement>>('caixa');
  protected readonly temRef = computed(() => !!this.loja.fase()?.passivas);
  protected readonly temMinha = computed(() => !!this.loja.e().minha?.passivas);
  protected readonly outras = computed(() => this.loja.e().referencia?.fases.filter((f) => f !== this.loja.fase() && f.passivas) ?? []);
  protected readonly nota = computed(() => (this.editando() ? this.conjunto() ? `Clique num ponto que só vale com o conjunto ${this.conjunto()}. O que depende dele vai junto.${this.extras()?.saldo?.passam ? ` Ainda ${this.extras()!.saldo.passam === 1 ? 'passa 1' : `passam ${this.extras()!.saldo.passam}`} do que cabe com uma arma na mão.` : ''}` : 'Clique num ponto para marcar com o caminho até ele, ou para desmarcar. Cada clique é salvo.' : this.trazendo() ? 'Baixando as imagens da árvore, do Path of Building. São 73 MB, só na primeira vez.' : this.temRef() && !this.temMinha() ? 'Sua árvore atual não foi registrada. Aqui aparece só a da referência.' : ''));
  private readonly poe = computed((): CenarioPoe | null => { const d = this.dados(), a = this.arte(); return d && a && montaPoe(d, a, this.loja.e().minha, this.temRef() ? this.loja.fase() : null, this.outras(), this.loja.e().perfil?.jogo?.set3); });
  private readonly cena = computed(() => { const d = this.dados(); return this.poe() ?? (d ? monta(d, this.loja.e().minha, this.temRef() ? this.loja.fase() : null, this.outras(), this.asc()) : null); });
  protected readonly acha = computed(() => { const q = dobra(this.busca().trim()), c = this.cena(); return new Set(q.length < 2 || !c ? [] : c.arv.nos.filter((n) => visivel(c, n) && dobra([n.n, n.p, ...n.e].join(' ')).includes(q)).map((n) => n.i)); });
  protected arrasto: { x: number; y: number; de: [number, number] } | null = null;
  private quadro = 0;
  private tam = { l: 0, a: 0 };
  private readonly ro = new ResizeObserver(() => { const r = this.caixa().nativeElement; this.tam = { l: r.clientWidth, a: r.clientHeight }; const v = this.vista(); if (v) this.vista.set({ ...v, ...this.tam }); else this.centra(); });
  protected readonly falhou = signal('');
  protected traz(): void { this.falhou.set(''); void this.loja.arvore().then((d) => this.dados.set(d), (e: Error) => this.falhou.set(e.message)); }
  constructor() {
    // o desenho simples aparece na hora e dá lugar ao do jogo quando as imagens chegam; o painel por cima do jogo não baixa nada
    const demora = setTimeout(() => this.trazendo.set(!this.mini() && this.loja.aj().imagens), 1200);
    queueMicrotask(() => void ArteArvore.abre(!this.mini(), () => this.chegou.update((v) => v + 1)).then((a) => {
      clearTimeout(demora); this.trazendo.set(false);
      if (!a) return;
      const estava = this.asc();
      this.arte.set(a); this.asc.set(false);
      if (estava) this.centra();
    }));
    this.traz();
    effect(() => { this.ro.observe(this.caixa().nativeElement); });
    effect(() => { if (this.cena() && !untracked(this.vista)) untracked(() => this.centra()); });
    effect(() => { const c = this.cena(), v = this.vista(), acha = new Set([...this.acha(), ...(this.editando() ? (this.extras()?.fora ?? []) : [])]), s = this.sobre()?.i; this.chegou(); this.compara(); if (!c || !v) return; cancelAnimationFrame(this.quadro); this.quadro = requestAnimationFrame(() => {
      const k = this.cv().nativeElement, l = Math.round(v.l * v.dpr), a = Math.round(v.a * v.dpr);
      if (k.width !== l || k.height !== a) { k.width = l; k.height = a; }
      const poe = this.poe(), arte = this.arte();
      if (poe && arte) pintaPoe(k.getContext('2d')!, poe, v, arte, { compara: this.compara(), acha, sobre: s });
      else pinta(k.getContext('2d')!, c, v, { fundo: true, alfa: 1, acha, sobre: s, figura: (n) => this.figura(n) });
    }); });
  }
  /** Desenhos já buscados, recortados em círculo uma vez só. Só entra aqui o que passou pela tela de perto. */
  private readonly figuras = new Map<number, HTMLCanvasElement | null>();
  protected readonly chegou = signal(0);
  private aviso = 0;
  private figura(n: NoArvore): HTMLCanvasElement | null {
    if (n.g == null || n.t === 'joia' || !this.loja.aj().imagens) return null;
    const tem = this.figuras.get(n.g);
    if (tem !== undefined) return tem;
    const g = n.g, i = new Image(); this.figuras.set(g, null);
    i.onload = () => {
      const c = document.createElement('canvas'), x = c.getContext('2d')!, l = 64; c.width = c.height = l;
      x.arc(l / 2, l / 2, l / 2, 0, Math.PI * 2); x.clip(); x.drawImage(i, 0, 0, l, l); this.figuras.set(g, c);
      // várias chegam juntas: um desenho para todas
      clearTimeout(this.aviso); this.aviso = window.setTimeout(() => this.chegou.update((v) => v + 1), 60);
    };
    i.src = urlPassiva(n.i);
    return null;
  }
  ngOnDestroy(): void { this.ro.disconnect(); cancelAnimationFrame(this.quadro); clearTimeout(this.aviso); this.figuras.clear(); }
  protected centra(): void { const c = this.cena(); if (c && this.tam.l) this.vista.set(enquadra(c, this.tam.l, this.tam.a)); }
  protected troca(): void { this.asc.update((v) => !v); this.sobre.set(null); if (this.arte() && this.asc()) { const { l, a } = this.tam; this.vista.set({ l, a, x: l / 2, y: a / 2, u: Math.min(l, a) / 3300, dpr: devicePixelRatio || 1 }); } else this.centra(); }
  protected mudaCompara(): void { comparava = !this.querComparar(); this.querComparar.set(comparava); }
  protected zoom(f: number, x = this.tam.l / 2, y = this.tam.a / 2): void {
    const v = this.vista();
    if (!v) return;
    const u = Math.min(0.9, Math.max(0.015, v.u * f)), k = u / v.u;
    this.vista.set({ ...v, u, x: x - (x - v.x) * k, y: y - (y - v.y) * k });
  }
  protected roda(e: WheelEvent): void { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); }
  protected pega(e: PointerEvent): void { this.arrasto = { x: e.clientX, y: e.clientY, de: [e.clientX, e.clientY] }; (e.target as HTMLElement).setPointerCapture(e.pointerId); }
  protected solta(e: PointerEvent): void {
    const a = this.arrasto, n = this.sobre();
    this.arrasto = null;
    // arrastar a árvore não marca ponto nenhum
    if (a && this.editando() && n && Math.hypot(e.clientX - a.de[0], e.clientY - a.de[1]) < 5) void this.loja.tenta('jogo.ponto', { no: n.i, conjunto: this.conjunto() }, '', (r) => r.texto);
  }
  protected desfaz(): void { void this.loja.tenta('build.desfaz', null, '', (r) => r.texto); }
  protected sai(): void { this.sobre.set(null); }
  protected move(e: PointerEvent): void {
    const v = this.vista(), c = this.cena();
    if (!v || !c) return;
    if (this.arrasto) { this.vista.set({ ...v, x: v.x + e.clientX - this.arrasto.x, y: v.y + e.clientY - this.arrasto.y }); this.arrasto = { ...this.arrasto, x: e.clientX, y: e.clientY }; return; }
    const x = (e.offsetX - v.x) / v.u, y = (e.offsetY - v.y) / v.u, folga = 5 / v.u;
    const n = c.arv.nos.find((q) => visivel(c, q) && q.t !== 'inicio' && Math.hypot(q.x - x, q.y - y) < raio(q) + folga) ?? null;
    this.sobre.set(n);
    if (n) { const a = 84 + n.e.reduce((s, t) => s + Math.ceil(t.length / 40) * 22, 0); this.dica.set({ x: Math.max(6, Math.min(e.offsetX + 16, this.tam.l - 330)), y: Math.max(6, Math.min(e.offsetY + 16, this.tam.a - a)) }); }
  }
  protected diz(n: NoArvore): string {
    const e = this.cena()?.est.get(n.i), r = this.temRef(), j = this.loja.e().perfil?.jogo, s = j ? [j.set1, j.set2, j.set3 ?? []].findIndex((l) => l.includes(n.i)) + 1 : 0;
    if (this.editando() && this.extras()?.fora.includes(n.i)) return 'O registro do jogo mostra este ponto, mas falta o caminho até ele. Clique para marcar.';
    if (s) return `Só com o conjunto de armas ${s}`;
    return e === 'falta' ? (this.temMinha() ? 'A referência usa, você ainda não' : 'A referência usa') : e === 'igual' ? (r ? 'As duas usam' : 'Você usa') : e === 'sobra' ? 'Só a sua usa' : e === 'outra' ? 'Usada em outra fase do guia' : 'Ninguém usa';
  }
}
@Component({
  selector: 'f-arvore', changeDetection: ChangeDetectionStrategy.OnPush, imports: [VistaArvore, Falta, SeletorFase],
  template: `<div class="pag"><div class="topo"><div><h1>Árvore passiva</h1><p>Arraste para mover e use a roda do mouse para aproximar.</p></div><f-fase />@if (loja.e().jogo.aberto) { <span class="aux">No jogo: {{ loja.aj().teclas.arvore }}</span> }</div>
    @if (loja.e().minha || loja.fase()) { <f-vista-arvore [edita]="edita() === '1'" /> } @else { <f-falta /> }</div>`,
  styles: ':host { display: block; height: 100%; } .pag { height: 100%; padding-bottom: 14px; }',
})
export class Arvore { protected readonly loja = inject(Loja); readonly edita = input(''); }
