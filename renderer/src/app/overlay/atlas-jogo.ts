import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { GRUPOS, type GrupoObjetivo, type Objetivo } from '../../../../shared/estrategias';
import { aparencia } from '../core/aparencia';
import { Loja } from '../core/loja';
import { LojaNav } from '../core/nav';
import { Icone } from '../shared/icone';
import { RotaAtlas } from '../shared/rota-atlas';

/** A rota por cima do Atlas do jogo. Só o quadro recebe o mouse: quem anda pelo Atlas é a pessoa. */
@Component({
  selector: 'f-atlas-jogo', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Icone, RotaAtlas],
  template: `@if (d(); as d) { <f-rota-atlas [foto]="d.foto" [plano]="d.p" [vista]="nav.vista()" [quadro]="caixa()" [fora]="d.fora" [ang]="d.lado?.ang ?? null" />
    <section #q [class.dir]="direita()" [class.mini]="nav.vista().mini" [style.zoom]="z()" data-mouse>
      <header><button class="obj" data-mouse [attr.aria-expanded]="troca()" title="Trocar o objetivo" (click)="troca.set(!troca())"><span>{{ nav.nome() }}</span><f-icone [n]="troca() ? 'cima' : 'baixo'" [t]="13" /></button>
        <button class="leve so" data-mouse [title]="nav.vista().mini ? 'Abrir o quadro' : 'Encolher o quadro'" [attr.aria-label]="nav.vista().mini ? 'Abrir o quadro' : 'Encolher o quadro'" (click)="nav.mudaVista({ mini: !nav.vista().mini })"><f-icone [n]="nav.vista().mini ? 'mais' : 'minimiza'" [t]="13" /></button>
        <button class="leve so" data-mouse title="Tirar a rota da tela" aria-label="Tirar a rota da tela" (click)="loja.tenta('atlas.tira', null)"><f-icone n="fecha" [t]="13" /></button></header>
      @if (troca()) { <div class="lista">@for (g of grupos(); track g.nome) { <h3>{{ g.nome }}</h3>@for (o of g.l; track o.id) { <button data-mouse [class.este]="o.id === nav.escolhido()?.id" (click)="escolhe(o)">{{ o.nome }}</button> } }</div> }
      @else if (!nav.vista().mini) {
        @if (d.p.rota.ok) {
          @if (d.p.rota.passos[0]; as um) { <div class="um"><span>Próximo mapa</span><strong>{{ um.motivo }}</strong></div>@if (d.lado; as q) { <p class="alerta">Fora da tela, {{ q.nome }}. Ande com o Atlas até lá e aperte {{ loja.aj().teclas.atlas || 'a tecla do Atlas' }} de novo.</p> } }
          <p>{{ d.p.rota.ganho }}</p>
          @if (d.p.rota.porque[0]; as x) { <p class="fraco">{{ x }}</p> }
          @if (d.p.rota.passos.length > 1 && nav.vista().visao !== 'minima') { <ol>@for (p of passos(); track p.no) { <li [class.alvo]="p.destino"><i></i><b class="num">{{ $index + 2 }}</b><span>{{ curto(p.motivo) }}</span></li> }@if (resto(); as n) { <li class="fraco">{{ n === 1 ? 'Mais 1 mapa' : 'Mais ' + n + ' mapas' }} na Forja</li> }</ol> }
          @if (d.p.rota.avisos[0]; as a) { <p class="alerta">{{ a }}</p> }
        } @else { <div class="um"><strong>Sem rota nesta tela</strong></div><p>{{ d.p.rota.ganho }}</p> }
        <div class="bts"><button class="bt" data-mouse title="Tira uma foto nova do Atlas" (click)="loja.tenta('atlas.denovo', null)">Atualizar rota</button><button class="bt" data-mouse (click)="detalhes()">Ver detalhes</button></div>
        <p class="aux">{{ juntas() }}Clicar ou andar pelo Atlas tira a rota da tela.</p>
      }</section> }`,
  styles: `:host { position: fixed; inset: 0; pointer-events: none; }
    section { position: absolute; left: 18px; top: 190px; width: 286px; display: grid; gap: 8px; padding: 0 12px 11px; pointer-events: auto; background: linear-gradient(180deg, rgb(32 34 40 / .93), rgb(18 20 24 / .93)); border: 1px solid rgb(255 255 255 / .13); border-top-color: var(--borda-ouro); border-radius: 10px; box-shadow: 0 10px 30px rgb(0 0 0 / .45); } .dir { left: auto; right: 18px; } .mini { padding-bottom: 0; width: auto; max-width: 286px; }
    header { display: flex; align-items: center; margin: 0 -8px 0 -12px; padding: 4px 0; border-bottom: 1px solid var(--linha); } .mini header { border: 0; } .so { width: 26px; min-height: 26px; }
    .obj { flex: 1; min-width: 0; display: flex; align-items: center; gap: 7px; padding: 4px 6px 4px 12px; background: none; border: 0; color: var(--ouro-claro); font-weight: 600; font-size: 14px; text-align: left; span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } &:hover { color: #fff; } }
    .lista { display: grid; gap: 1px; max-height: 470px; overflow: auto; margin: 0 -6px; h3 { font-size: 12px; font-weight: 500; color: var(--fraco); padding: 7px 6px 2px; } button { text-align: left; background: none; border: 0; border-radius: 5px; padding: 3px 6px; font-size: 13px; &:hover { background: rgb(255 255 255 / .07); } } .este { color: var(--ouro-claro); background: var(--marcado); } }
    .um { display: grid; gap: 1px; span { font-size: 12px; color: var(--fraco); } strong { font-size: 16px; line-height: 1.25; color: var(--titulo); } } p { font-size: 13px; line-height: 1.35; margin: 0; } p.aux { font-size: 11.5px; }
    ol { display: grid; gap: 3px; font-size: 13px; li { display: flex; align-items: center; gap: 7px; } i { width: 7px; height: 7px; border-radius: 50%; border: 1.5px solid var(--ouro-medio); flex: none; } .alvo i { border-radius: 1px; transform: rotate(45deg); background: var(--ouro); } b { color: var(--ouro); min-width: 12px; } span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } }
    .bts { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; .bt { min-height: 28px; font-size: 13px; padding: 2px 6px; } }`,
})
export class AtlasJogo {
  protected readonly loja = inject(Loja);
  protected readonly nav = inject(LojaNav);
  private readonly q = viewChild<ElementRef<HTMLElement>>('q');
  private readonly alt = signal(innerHeight);
  protected readonly z = computed(() => this.alt() / 1080);
  protected readonly troca = signal(false);
  /** O conselho de farm e a conta da build demoram um pouco; passado isto, a rota sai com o que houver. */
  private readonly tarde = signal(false);
  protected readonly d = computed(() => (this.nav.pronta() || this.tarde() ? this.nav.plano() : null));
  protected readonly passos = computed(() => this.d()?.p.rota.passos.slice(1, this.nav.vista().visao === 'completa' ? 8 : this.nav.vista().frente) ?? []);
  protected readonly resto = computed(() => Math.max(0, (this.d()?.p.rota.passos.length ?? 0) - 1 - this.passos().length));
  protected readonly juntas = computed(() => { const l = this.d()?.l; return !l ? '' : l.solta ? 'Esta tela não encaixou nas leituras anteriores. ' : this.nav.vista().junta && l.junto.leituras > 1 ? `${l.junto.leituras} leituras juntas, ${l.junto.nos.length} mapas. ` : ''; });
  protected readonly grupos = computed(() => (Object.entries(GRUPOS) as [GrupoObjetivo, string][]).map(([id, nome]) => ({ nome, l: (this.nav.base()?.objetivos ?? []).filter((o) => o.grupo === id && !o.escolhe) })).filter((g) => g.l.length));
  /** O quadro troca de lado quando ficaria em cima da rota. */
  protected readonly direita = computed(() => { const d = this.d(); if (!d) return false; const l = d.foto.l, a = d.foto.a, k = a / 1080, na = (de: number): number => d.p.rota.passos.slice(0, 5).filter((p) => { const n = d.foto.nos[p.no]; return n.x > de && n.x < de + 330 * k && n.y > 150 * k && n.y < 640 * k; }).length; return na(0) > na(l - 330 * k); });
  protected readonly caixa = computed(() => { const d = this.d(); if (!d) return null; const k = d.foto.a / 1080, l = 304 * k; return { x: this.direita() ? d.foto.l - l - 18 * k : 0, y: 180 * k, l: l + 18 * k, a: (this.nav.vista().mini ? 60 : 420) * k }; });
  constructor() {
    document.documentElement.classList.add('vidro');
    aparencia('');
    setTimeout(() => this.tarde.set(true), 1200);
    // o clique só para no quadro; o resto da tela é do jogo
    effect((fim) => {
      const s = this.q()?.nativeElement;
      if (!s) return;
      this.direita(); this.z();
      const diz = (): void => { const b = s.getBoundingClientRect(); void this.loja.pede('atlas.mede', { areas: [{ x: b.x, y: b.y, l: b.width, a: b.height }] }).catch(() => undefined); };
      const o = new ResizeObserver(diz), n = requestAnimationFrame(diz); o.observe(s);
      fim(() => { o.disconnect(); cancelAnimationFrame(n); });
    });
  }
  @HostListener('window:resize') protected mudou(): void { this.alt.set(innerHeight); }
  protected curto(t: string): string { return t.replace(/:.*/, ''); }
  protected escolhe(o: Objetivo): void { this.troca.set(false); void this.nav.escolhe(o.id); }
  protected detalhes(): void { void this.loja.tenta('janela.abre', { rota: 'navegar' }); void this.loja.tenta('atlas.tira', null); }
}
