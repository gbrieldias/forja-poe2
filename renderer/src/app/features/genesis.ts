import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, untracked, viewChild, type OnDestroy } from '@angular/core';
import type { ArvoreGenesis, FocoGenesis, NoGenesis, WombGenesis } from '../../../../shared/tipos';
import { Loja } from '../core/loja';
import { LojaMapas } from '../core/mapas';
import { Arte, urlPassiva, urlPeca } from '../shared/arte';
import { caixaDe, pintaGenesis, RAIO_G, type VistaG } from '../shared/desenho-genesis';
import { Icone } from '../shared/icone';
import { SemRegistro } from './tempos';
import { conta as plural, dobra } from '../../../../shared/texto';
import { Abrindo } from '../shared/abrindo';

const WOMBS: [WombGenesis, string][] = [['Currency', 'Currency'], ['Ring', 'Anéis'], ['Amulet', 'Amuletos'], ['Belt', 'Cintos']];
const NOMES: Record<string, string> = { Currency: 'Currency Womb', Ring: 'Ring Womb', Amulet: 'Amulet Womb', Belt: 'Belt Womb', Breachstone: 'Breachstone Womb' };
const GIFT: Record<string, string> = { Currency: 'Lavish Wombgift', Ring: 'Signet Wombgift', Amulet: 'Ornate Wombgift', Belt: 'Banded Wombgift', Breachstone: 'Revelatory Wombgift' };
/** A Genesis Tree desenhada como a do jogo: a pessoa escolhe o que quer buscar, e a tela diz qual ponto pegar e aonde ir para ganhar o próximo. */
@Component({
  selector: 'f-genesis', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Abrindo, Arte, Icone, SemRegistro],
  template: `<div class="pag"><div class="topo"><div><h1>Genesis Tree</h1><p>Escolha o que quer buscar. A árvore mostra qual ponto pegar, e o lado mostra aonde ir para ganhar o próximo.</p></div></div>
    <f-sem-registro />
    <div class="ferro">
      <div class="grupo" role="group" aria-label="O que buscar">@for (w of wombs; track w[0]) { <button [attr.aria-pressed]="womb() === w[0]" (click)="abre(w[0])">{{ w[1] }}</button> }</div>
      @for (f of daWomb(); track f.id) { <button class="bt" [attr.aria-pressed]="f.id === foco()?.id" (click)="escolhe(f)">{{ f.nome }}</button> }
      <span class="puxa"></span><input placeholder="Procurar na árvore" aria-label="Procurar na árvore" [value]="busca()" (input)="busca.set($any($event.target).value)">@if (busca().length > 1) { <span class="aux num">{{ plural(acha().size, 'encontrado', 'encontrados') }}</span> }
      <button class="bt" (click)="tudo.set(!tudo()); vai()" [attr.aria-pressed]="tudo()">Árvore inteira</button></div>
    <div class="corpo">
      <div class="tela" #caixa><canvas #cv role="img" aria-label="Genesis Tree. O caminho sugerido está na lista ao lado." (pointerdown)="pega($event)" (pointermove)="move($event)" (pointerup)="solta($event)" (pointercancel)="arrasto = null" (pointerleave)="sobre.set(null)" (wheel)="roda($event)"></canvas>
        @if (!arv()) { <f-abrindo class="meio" [erro]="falhou()" (denovo)="traz()">Abrindo a Genesis Tree…</f-abrindo> }
        <div class="lupa"><button class="bt so" title="Afastar" aria-label="Afastar" (click)="zoom(1 / 1.3)"><f-icone n="minimiza" [t]="14" /></button><button class="bt so" title="Aproximar" aria-label="Aproximar" (click)="zoom(1.3)"><f-icone n="mais" [t]="14" /></button></div>
        <ul class="legenda"><li><i class="p"></i>já pegou</li><li><i class="r"></i>pegar, na ordem dos números</li>@if (sobram().length) { <li><i class="s"></i>pode tirar</li> }</ul>
        @if (sobre(); as n) { <div class="dica" [style.left.px]="dica().x" [style.top.px]="dica().y"><strong [class]="n.t ? 'especial' : 'ouro'">{{ n.nome }}</strong>@for (l of n.e; track $index) { <p>{{ l }}</p> }@if (n.op.length) { <p class="fraco">Escolha uma:</p>@for (l of n.op; track $index) { <p>• {{ l }}</p> } }@if (porque(n); as d) { <p class="ganho">{{ d }}.</p> }@if (n.t !== 2) { <p class="aux">{{ pegos().has(n.i) ? 'Já pegou. Clique para desmarcar.' : 'Ainda não pegou. Clique para marcar.' }}</p> }</div> }
      </div>
      @if (foco(); as f) { @if (m.e()?.genesis; as g) { <aside>
        <section class="quadro agora"><header><h2>Agora</h2><span class="aux num">Usou {{ conta().usados }} de {{ conta().ganhos }}</span></header>
          @if (proximo(); as p) {
            @if (conta().livres > 0) { <p class="aux">{{ conta().livres === 1 ? 'Você tem 1 ponto livre' : 'Você tem ' + conta().livres + ' pontos livres' }}. Pegue:</p> }
            @else if (sobram().length) { <p class="alerta">{{ sobram().length === 1 ? '1 ponto seu não ajuda' : sobram().length + ' pontos seus não ajudam' }} neste foco. Tirar é de graça: tire e pegue:</p> }
            @else { <p class="aux">Com o próximo ponto que ganhar, pegue:</p> }
            <button class="linha" (click)="foca(p.no)"><b class="num">{{ p.n }}</b><span><strong>{{ p.nome }}</strong><small>{{ p.porque }}.</small></span></button>
          } @else { <p class="ganho">Você já pegou tudo deste foco.</p> }
          @if (ida(); as x) { @if (conta().livres <= 0 || !proximo()) { <h3>Aonde ir para ganhar mais</h3> } @else { <h3>Depois, aonde ir</h3> }<p><strong class="ouro">{{ x.onde }}</strong>&ngsp;<span class="marca ganho">+{{ x.ganha }}</span></p><p>{{ x.nome }}. {{ x.como }}</p> }
          @else { <p class="ganho">Você já ganhou os {{ arv()!.max[f.womb] }} pontos desta womb.</p> }
        </section>
        <section class="quadro"><header><h2>{{ f.nome }}</h2></header><p>{{ f.diz }}</p>
          <p class="gift"><f-arte [peca]="{ nome: gift[f.womb] }" [t]="34" /><span>Use <strong>{{ gift[f.womb] }}</strong>. {{ f.nivel }}</span></p>
          <ol class="linhas">@for (p of passos(); track p.no) { <li><button class="linha" [class.feito]="p.tem" (click)="foca(p.no)"><b class="num">{{ p.tem ? '✓' : p.n }}</b><span><strong>{{ p.nome }}</strong><small class="fraco">{{ p.porque }}</small></span></button></li> }</ol></section>
        <section class="quadro"><header><h2>De onde vêm os pontos</h2></header><ul class="linhas">@for (x of fontes(); track x.id) { <li><label [title]="x.marcou || x.como"><input type="checkbox" [checked]="x.feita" (change)="muda({ fonte: x.id })"><span><strong>{{ x.nome }}</strong><small class="fraco">{{ x.onde }}</small></span><span class="num ganho">+{{ x.ganha }}</span></label></li> }</ul></section>
        <p class="aux">Os pontos ficam apagados no jogo até você usar Wombgifts: cada um usado na womb libera de 3 a 5. Para liberar, use os mais baratos.</p>
        <p class="aux">Pesquisado em {{ arv()!.data }}, patch {{ arv()!.patch }}. Quanto cada passo da missão dá vem de um guia só; os totais foram conferidos em outro.</p></aside> } }
    </div></div>`,
  styles: `:host { display: block; height: 100%; } .pag { height: 100%; padding-bottom: 14px; } .ferro { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; .puxa { margin-left: auto; } input { width: 170px; } }
    .corpo { flex: 1; min-height: 0; display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr) 330px; } aside { overflow: auto; display: grid; gap: 12px; align-content: start; h3 { margin-top: 12px; } }
    .linha { display: flex; gap: 10px; width: 100%; padding: 4px; border: 0; border-radius: 4px; background: none; text-align: left; &:hover { background: var(--passa); } > b { flex: none; width: 22px; height: 22px; border-radius: 50%; background: var(--ganho); color: #14110e; display: grid; place-items: center; font-size: 12px; } &.feito { > b { background: #c22f97; color: #fff; } strong { color: var(--fraco); font-weight: 500; } } } small { display: block; }
    .agora { border-color: #7a2f68; } .gift { display: flex; gap: 10px; align-items: center; margin: 8px 0; } label { display: grid; grid-template-columns: auto 1fr auto; gap: 10px; align-items: center; width: 100%; cursor: pointer; }
    .tela { position: relative; min-height: 260px; border: 1px solid var(--linha); border-radius: var(--raio); background: #0a050b; overflow: hidden; } canvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; touch-action: none; &:active { cursor: grabbing; } } .meio { position: absolute; inset: 45% 0 auto; text-align: center; }
    .lupa { position: absolute; right: 8px; top: 8px; display: grid; gap: 6px; } .legenda { position: absolute; left: 10px; top: 8px; display: flex; gap: 14px; padding: 3px 10px; border-radius: 4px; background: rgb(10 5 11 / .7); pointer-events: none; font-size: 13px; color: var(--texto-2); li { display: flex; gap: 6px; align-items: center; } i { width: 10px; height: 10px; border-radius: 50%; } .p { background: #ff5fc8; } .r { background: var(--ganho); } .s { background: var(--perda); } }
    .dica { position: absolute; width: 320px; pointer-events: none; padding: 8px 12px; background: var(--elevado); border: 1px solid #7a2f68; border-radius: var(--raio); display: grid; gap: 3px; }`,
})
export class GenesisTela implements OnDestroy {
  protected readonly loja = inject(Loja);
  protected readonly plural = plural;
  protected readonly m = inject(LojaMapas);
  protected readonly wombs = WOMBS;
  protected readonly gift = GIFT;
  protected readonly arv = signal<ArvoreGenesis | null>(null);
  protected readonly busca = signal('');
  protected readonly tudo = signal(false);
  protected readonly sobre = signal<NoGenesis | null>(null);
  protected readonly dica = signal({ x: 0, y: 0 });
  private readonly vista = signal<VistaG | null>(null);
  private readonly tam = signal({ l: 0, a: 0 });
  private readonly chegou = signal(0);
  private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  private readonly caixa = viewChild.required<ElementRef<HTMLElement>>('caixa');
  protected arrasto: { x: number; y: number; andou: number } | null = null;
  private quadro = 0;
  private readonly figuras = new Map<string, HTMLImageElement>();
  private readonly ro = new ResizeObserver(() => { const r = this.caixa().nativeElement; this.tam.set({ l: r.clientWidth, a: r.clientHeight }); });
  private readonly por = computed(() => new Map((this.arv()?.nos ?? []).map((n) => [n.i, n])));
  protected readonly pegos = computed(() => new Set(this.m.e()?.genesis.pegos ?? []));
  private readonly escolhido = computed(() => this.m.e()?.genesis.foco ?? '');
  protected readonly foco = computed(() => { const l = this.arv()?.focos; return l?.find((f) => f.id === this.escolhido()) ?? l?.[0] ?? null; });
  protected readonly womb = computed(() => this.foco()?.womb ?? 'Currency');
  protected readonly daWomb = computed(() => (this.arv()?.focos ?? []).filter((f) => f.womb === this.womb()));
  protected readonly passos = computed(() => (this.foco()?.passos ?? []).map((p, i) => ({ ...p, n: i + 1, nome: this.por().get(p.no)?.nome ?? '', tem: this.pegos().has(p.no) })));
  protected readonly proximo = computed(() => this.passos().find((p) => !p.tem) ?? null);
  /** pontos gastos nesta womb que não são do foco */
  protected readonly sobram = computed(() => { const f = new Set(this.passos().map((p) => p.no)); return [...this.pegos()].filter((i) => this.por().get(i)?.womb === this.womb() && !f.has(i)); });
  protected readonly conta = computed(() => { const p = this.m.e()?.genesis.pontos[this.womb()] ?? { usados: 0, ganhos: 0 }; return { ...p, livres: p.ganhos - p.usados }; });
  protected readonly fontes = computed(() => (this.m.e()?.genesis.fontes ?? []).filter((x) => !x.womb || x.womb === this.womb()));
  protected readonly ida = computed(() => this.fontes().find((x) => !x.feita) ?? null);
  protected readonly acha = computed(() => { const q = dobra(this.busca().trim()); return new Set(q.length < 2 ? [] : (this.arv()?.nos ?? []).filter((n) => n.t !== 2 && dobra([n.nome, ...n.e, ...n.op].join(' ')).includes(q)).map((n) => n.i)); });
  private readonly perto = computed(() => { const a = this.arv(), p = this.pegos(), r = new Set<number>(), tem = (n: NoGenesis) => n.t === 2 || p.has(n.i); for (const f of a?.fios ?? []) { const x = a!.nos[f[0]], y = a!.nos[f[1]]; if (tem(x) && !tem(y)) r.add(y.i); if (tem(y) && !tem(x)) r.add(x.i); } return r; });
  protected readonly falhou = signal('');
  protected traz(): void { this.falhou.set(''); void this.loja.pede('genesis.arvore', null).then((a) => { if (this.loja.aj().imagens) this.pedeFiguras(a); this.arv.set(a); }, (e: Error) => this.falhou.set(e.message)); }
  constructor() {
    this.traz();
    effect(() => { this.ro.observe(this.caixa().nativeElement); });
    effect(() => { if (this.arv() && this.m.e() && this.tam().l && !untracked(this.vista)) untracked(() => this.vai()); });
    effect(() => {
      const a = this.arv(), v = this.vista(), t = this.tam(), e = { pegos: this.pegos(), passos: new Map(this.passos().map((p) => [p.no, p.n])), perto: this.perto(), proximo: this.proximo()?.no ?? null, womb: this.tudo() ? '' : this.womb(), acha: this.acha(), sobre: this.sobre()?.i ?? null, sobram: new Set(this.sobram()) };
      this.chegou();
      if (!a || !v || !t.l) return;
      cancelAnimationFrame(this.quadro);
      this.quadro = requestAnimationFrame(() => {
        const k = this.cv().nativeElement, d = devicePixelRatio, l = Math.round(t.l * d), h = Math.round(t.a * d);
        if (k.width !== l || k.height !== h) { k.width = l; k.height = h; }
        pintaGenesis(k.getContext('2d')!, a, v, { ...t, d }, e, (n) => { const i = this.figuras.get(n.t === 2 ? n.womb : String(n.g)); return i?.naturalWidth ? i : null; }, NOMES);
      });
    });
  }
  ngOnDestroy(): void { this.ro.disconnect(); cancelAnimationFrame(this.quadro); }
  /** Uma busca por desenho diferente: oito ícones e os cinco Wombgifts. */
  private pedeFiguras(a: ArvoreGenesis): void {
    for (const n of a.nos) {
      const k = n.t === 2 ? n.womb : String(n.g);
      if (this.figuras.has(k)) continue;
      const i = new Image(); this.figuras.set(k, i); i.onload = () => this.chegou.update((q) => q + 1); i.src = n.t === 2 ? urlPeca({ nome: GIFT[n.womb] }) : urlPassiva(n.g);
    }
  }
  protected muda(a: { foco?: string; no?: number; fonte?: string }): void { void this.loja.tenta('genesis.muda', a); }
  protected abre(w: WombGenesis): void { const f = this.arv()?.focos.find((x) => x.womb === w); if (f && w !== this.womb()) this.escolhe(f); }
  protected escolhe(f: FocoGenesis): void { this.tudo.set(false); this.muda({ foco: f.id }); this.vai(f.womb); }
  protected porque(n: NoGenesis): string { return this.passos().find((p) => p.no === n.i)?.porque ?? ''; }
  protected vai(womb: string = this.womb()): void {
    const a = this.arv(), t = this.tam();
    if (!a || !t.l) return;
    const [x0, y0, x1, y1] = caixaDe(a, this.tudo() ? '' : womb), u = Math.min(t.l / (x1 - x0), t.a / (y1 - y0));
    this.vista.set({ u, x: t.l / 2 - ((x0 + x1) / 2) * u, y: t.a / 2 - ((y0 + y1) / 2) * u });
  }
  protected foca(i: number): void { const n = this.por().get(i), t = this.tam(), u = Math.max(0.28, this.vista()?.u ?? 0); if (n) { this.vista.set({ u, x: t.l / 2 - n.x * u, y: t.a / 2 - n.y * u }); this.mostra(n, t.l / 2, t.a / 2); } }
  protected zoom(f: number, x = this.tam().l / 2, y = this.tam().a / 2): void { const v = this.vista(); if (!v) return; const u = Math.min(1.2, Math.max(0.04, v.u * f)), k = u / v.u; this.vista.set({ u, x: x - (x - v.x) * k, y: y - (y - v.y) * k }); }
  protected roda(e: WheelEvent): void { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); }
  protected pega(e: PointerEvent): void { this.arrasto = { x: e.clientX, y: e.clientY, andou: 0 }; (e.target as HTMLElement).setPointerCapture(e.pointerId); }
  /** Clique parado marca ou desmarca o ponto; com o mouse andando é só mover a árvore. */
  protected solta(e: PointerEvent): void { const a = this.arrasto; this.arrasto = null; if (!a || a.andou > 5) return; const n = this.em(e); if (n && n.t !== 2) this.muda({ no: n.i }); }
  protected move(e: PointerEvent): void {
    const v = this.vista();
    if (!v) return;
    if (this.arrasto) { const dx = e.clientX - this.arrasto.x, dy = e.clientY - this.arrasto.y; this.vista.set({ ...v, x: v.x + dx, y: v.y + dy }); this.arrasto = { x: e.clientX, y: e.clientY, andou: this.arrasto.andou + Math.abs(dx) + Math.abs(dy) }; return; }
    const n = this.em(e);
    if (n) this.mostra(n, e.offsetX, e.offsetY); else this.sobre.set(null);
  }
  private em(e: PointerEvent): NoGenesis | null { const v = this.vista()!, x = (e.offsetX - v.x) / v.u, y = (e.offsetY - v.y) / v.u; return this.arv()?.nos.find((q) => Math.hypot(q.x - x, q.y - y) < RAIO_G[q.t] + 4 / v.u) ?? null; }
  private mostra(n: NoGenesis, x: number, y: number): void {
    const a = 80 + [...n.e, ...n.op, this.porque(n)].reduce((s, t) => s + Math.ceil(t.length / 42) * 23, 0), t = this.tam();
    this.sobre.set(n); this.dica.set({ x: Math.max(6, Math.min(x + 16, t.l - 330)), y: Math.max(6, Math.min(y + 16, t.a - a)) });
  }
}
