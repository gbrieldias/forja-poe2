import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, HostListener, inject, signal, untracked, viewChild } from '@angular/core';
import type { PassoAgora } from '../../../../shared/agora';
import { comoFoi } from '../../../../shared/avisos';
import type { AjustesAgora } from '../../../../shared/tipos';
import { LojaAgora } from '../core/agora';
import { aparencia } from '../core/aparencia';
import { LojaFarming } from '../core/farming';
import { Loja } from '../core/loja';
import { LojaMapas, relogio } from '../core/mapas';
import { Icone } from '../shared/icone';

/** Nestes passos o motivo já diz o que fazer; nos outros, a lista de como fazer é que interessa. */
const PELO_MOTIVO: PassoAgora['id'][] = ['parada', 'tier', 'resist', 'mortes', 'atlas', 'build'];
/** Pequeno, no canto do jogo: o passo de agora, o seguinte e os avisos. Só o cabeçalho e os botões recebem o mouse. */
@Component({
  selector: 'f-agora-jogo', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Icone],
  template: `@if (loja.pronto()) {
    <section #q [style.zoom]="z()" [style.--fundo-q]="alfa()" [class.mini]="mini()">
      <header data-mouse>
        <span class="alca" title="Arraste para mudar de lugar"><f-icone n="bigorna" [t]="17" /></span>
        @if (mini()) { <strong class="corta alca">{{ graves() ? visiveis()[0].titulo : (guia()?.p?.t ?? um()?.titulo ?? 'Nada pendente') }}</strong> }
        @else { <div role="tablist">@if (guia()) { <button role="tab" [attr.aria-selected]="aba() === 'guia'" (click)="aba.set('guia')">Guia</button> }<button role="tab" [attr.aria-selected]="aba() === 'agora'" (click)="aba.set('agora')">Agora</button><button role="tab" [attr.aria-selected]="aba() === 'avisos'" (click)="aba.set('avisos')">Avisos@if (visiveis().length) { <b class="num" [class]="visiveis()[0].tom">{{ visiveis().length }}</b> }</button></div><span class="alca puxa"></span> }
        @if (m.aqui(); as a) { <span class="num tempo" [title]="media() ? 'Sua média neste nível: ' + r(media()) : 'Tempo neste mapa'" [class.parado]="a.desde == null">{{ r(m.tempo(a)) }}</span> }
        @if (mini() && visiveis().length) { <button class="conta" title="Ver os avisos" aria-label="Ver os avisos" (click)="aba.set('avisos'); muda({ mini: false })"><b class="num" [class]="visiveis()[0].tom">{{ visiveis().length }}</b></button> }
        <button class="so" [title]="mini() ? 'Mostrar tudo' : 'Deixar só uma linha'" [attr.aria-label]="mini() ? 'Mostrar tudo' : 'Deixar só uma linha'" (click)="muda({ mini: !mini() })"><f-icone [n]="mini() ? 'baixo' : 'minimiza'" [t]="13" /></button>
        <button class="so" [title]="dicaX()" aria-label="Tirar da tela" (click)="loja.tenta('agora.tira', null)"><f-icone n="fecha" [t]="14" /></button>
      </header>
      @if (!mini()) {
        <main>
          @if (aba() === 'guia' && guia(); as x) {
              <p class="onde num">{{ x.nome }}, passo {{ x.a.n }} de {{ x.a.de }}</p><progress [value]="x.a.feitos" [max]="x.a.de"></progress><h2>{{ x.p.t }}</h2>@for (f of x.p.faca.slice(0, 2); track f) { <p>{{ f }}</p> }
              @if (x.p.alertas?.[0]; as a) { <p class="cuidado">{{ a }}</p> }
              <div class="bts">@if (x.j.estado === 'pausada') { <button class="bt" data-mouse (click)="fa.anda('retoma')">Continuar</button> } @else { <button class="bt" data-mouse (click)="fa.anda('proximo')">Feito</button> }<button class="bt" data-mouse [disabled]="!x.i" (click)="fa.anda('anterior')">Voltar</button><button class="bt" data-mouse (click)="loja.tenta('janela.abre', { rota: 'passos' })">Detalhes</button></div>
              @if (loja.aj().teclas.atlas; as t) { <p class="depois">{{ t }} mostra a rota no Atlas</p> }
          } @else if (aba() !== 'avisos') {
            @if (um(); as p) {
              <h2>{{ p.titulo }}</h2>@for (l of linhas(); track l) { <p>{{ l }}</p> }
              @if (p.id === 'registro') { <div class="bts"><button class="bt" data-mouse (click)="m.liga()">Ligar a leitura</button></div> }
              @if (p.marca; as id) { <div class="bts"><button class="bt" data-mouse (click)="loja.tenta('mapas.marca', { id })">Já fiz</button></div> }
              @if (passos()[1]; as d) { <p class="depois"><b>Depois</b>{{ d.titulo }}</p> }
              @if (foi(); as f) { <p class="depois"><b>Último mapa</b><span class="num">{{ f.nome }}, {{ r(f.tempo) }}</span>@if (f.dif != null) { <span class="num" [class.bom]="f.dif <= 0">, {{ r(abs(f.dif)) }} {{ f.dif <= 0 ? 'mais rápido que' : 'acima da' }} {{ f.dif <= 0 ? 'a média' : 'média' }}</span> }@if (f.mortes) { <span class="mal num">, {{ f.mortes === 1 ? '1 morte' : f.mortes + ' mortes' }}</span> }</p> }
            } @else { <p>{{ m.e() ? 'Nada pendente pelo que a Forja consegue ver.' : 'Lendo o registro do jogo…' }}</p> }
          } @else {
            @for (a of visiveis().slice(0, max); track a.chave) { <article [class]="a.tom"><div><h2>{{ a.titulo }}</h2><p>{{ a.texto }}</p>@if (a.faz) { <p class="faz">{{ a.faz }}</p> }</div><button class="so" data-mouse title="Já sei: some até mudar" aria-label="Dispensar este aviso" (click)="dispensa(a.chave)"><f-icone n="certo" [t]="14" /></button></article> }
            @empty { <p>Nada pede atenção agora.</p> }
            @if (visiveis().length > max) { <p class="depois">E mais {{ visiveis().length - max }}. Dispense os de cima para ver.</p> }
          }
        </main>
      }
    </section> }`,
  styles: `
    :host { position: fixed; inset: 0; pointer-events: none; } section { width: 300px; background: rgb(18 20 25 / var(--fundo-q)); border: 1px solid var(--borda-ouro); border-radius: 9px; overflow: hidden; text-shadow: 0 1px 2px rgb(0 0 0 / .7); }
    header { pointer-events: auto; display: flex; align-items: center; gap: 4px; height: 30px; padding: 0 5px 0 8px; border-bottom: 1px solid var(--linha-2); color: var(--ouro-claro); } .mini header { border: 0; } .alca { -webkit-app-region: drag; display: inline-flex; align-items: center; align-self: stretch; } .puxa { flex: 1; }
    header strong { flex: 1; min-width: 0; display: block; line-height: 30px; font-size: 13px; color: var(--titulo); margin-left: 3px; }
    [role=tablist] { display: flex; align-self: stretch; margin-left: 3px; } button { background: none; border: 0; padding: 0; color: var(--fraco); } [role=tab] { display: flex; align-items: center; gap: 5px; padding: 0 8px; font-size: 12.5px; font-weight: 600; border-bottom: 2px solid transparent; &:hover { color: var(--texto); } &[aria-selected=true] { color: var(--ouro-claro); border-color: var(--ouro); } }
    b.num { min-width: 17px; height: 17px; padding: 0 4px; border-radius: 9px; display: inline-grid; place-items: center; font-size: 11px; font-weight: 700; color: #17120b; text-shadow: none; background: var(--info); &.grave { background: var(--perda); } &.alerta { background: var(--alerta); } }
    .tempo { font-size: 12.5px; color: var(--texto-2); padding: 0 3px; } .parado { color: var(--apagado); } .so { width: 23px; height: 23px; display: grid; place-items: center; border-radius: 5px; flex: none; &:hover { background: var(--passa); color: var(--ouro-claro); } }
    main { padding: 8px 11px 10px; display: grid; gap: 5px; } h2 { font-size: 14px; line-height: 1.25; color: var(--ouro-claro); } p { font-size: 12.5px; line-height: 1.36; color: var(--texto); } .depois { color: var(--fraco); border-top: 1px solid var(--linha); padding-top: 6px; margin-top: 2px; b { color: var(--texto-2); margin-right: 6px; } } .bom { color: var(--ganho); } .mal { color: var(--perda); }
    .bts { display: flex; gap: 6px; } .onde { color: var(--fraco); } .cuidado { color: var(--alerta); } progress { height: 4px; } .bt, article .so { pointer-events: auto; } .bt { min-height: 26px; padding: 1px 11px; font-size: 12.5px; border: 1px solid var(--borda-ouro); color: var(--destaque); }
    article { display: flex; gap: 6px; padding: 2px 0 2px 9px; border-left: 3px solid var(--info); > div { flex: 1; display: grid; gap: 2px; } h2 { font-size: 13px; color: var(--titulo); } + article { margin-top: 4px; } .faz { color: var(--texto-2); } } .grave { border-color: var(--perda); h2 { color: var(--perda); } } .alerta { border-color: var(--alerta); h2 { color: var(--alerta); } }`,
})
export class AgoraJogo {
  protected readonly loja = inject(Loja);
  protected readonly m = inject(LojaMapas);
  private readonly dados = inject(LojaAgora);
  protected readonly fa = inject(LojaFarming);
  /** só com o guia fixado pela pessoa */
  protected readonly guia = computed(() => (this.fa.e()?.fixa ? this.fa.aqui() : null));
  private readonly temGuia = computed(() => !!this.guia());
  protected readonly r = relogio;
  /** mais que isso tapa o jogo */
  protected readonly max = 3;
  protected readonly aba = signal<'agora' | 'avisos' | 'guia'>('agora');
  private readonly q = viewChild<ElementRef<HTMLElement>>('q');
  private readonly larg = signal(innerWidth);
  protected readonly z = computed(() => this.larg() / 300);
  /** a mesma transparência do painel, sem deixar o texto sumir sobre o chão claro */
  protected readonly alfa = computed(() => String(Math.max(0.5, 1 - this.loja.aj().aparencia.painel / 100)));
  protected readonly mini = computed(() => this.loja.aj().agora.mini);
  protected readonly passos = this.dados.passos;
  protected readonly um = computed(() => this.passos()[0] ?? null);
  protected readonly linhas = computed(() => { const p = this.um(); return !p ? [] : [...(PELO_MOTIVO.includes(p.id) && p.porque ? [p.porque] : []), ...p.faz].slice(0, p.id === 'mapa' ? 3 : 2); });
  protected readonly foi = computed(() => comoFoi(this.m.e()?.lista ?? []));
  protected readonly abs = Math.abs;
  private readonly vistos = signal<ReadonlySet<string>>(new Set());
  protected readonly visiveis = computed(() => this.dados.avisos().filter((a) => !this.vistos().has(a.chave)));
  protected readonly graves = computed(() => this.visiveis()[0]?.tom === 'grave');
  protected readonly media = computed(() => { const n = this.m.aqui()?.nivel, v = (this.m.e()?.lista ?? []).filter((x) => x.nivel === n && x.vale); return v.length ? v.reduce((s, x) => s + x.tempo, 0) / v.length : 0; });
  protected readonly dicaX = computed(() => { const t = this.loja.aj().teclas.agora; return 'Tirar até o jogo abrir de novo' + (t ? `. ${t} traz de volta` : ''); });
  constructor() {
    document.documentElement.classList.add('vidro');
    aparencia('');
    effect(() => { const t = this.temGuia(); untracked(() => this.aba.update((a) => (t ? 'guia' : a === 'guia' ? 'agora' : a))); });
    // o tamanho da janela é o do que está escrito, e o clique só para nos botões
    effect((fim) => {
      const s = this.q()?.nativeElement;
      if (!s) return;
      this.mini(); this.guia(); this.aba(); this.visiveis(); this.um(); this.z();
      const diz = (): void => { const c = s.getBoundingClientRect(); void this.loja.pede('agora.mede', { a: Math.min(5000, Math.ceil(c.height)), areas: [...s.querySelectorAll('[data-mouse]')].slice(0, 24).map((e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, l: b.width, a: b.height }; }) }).catch(() => undefined); };
      const o = new ResizeObserver(diz), n = requestAnimationFrame(diz); o.observe(s);
      fim(() => { o.disconnect(); cancelAnimationFrame(n); });
    });
  }
  @HostListener('window:resize') protected mudou(): void { this.larg.set(innerWidth); }
  protected muda(a: Partial<AjustesAgora>): void { void this.loja.tenta('ajustes.muda', { agora: { ...this.loja.aj().agora, ...a } }); }
  protected dispensa(chave: string): void { this.vistos.update((v) => new Set(v).add(chave)); }
}
