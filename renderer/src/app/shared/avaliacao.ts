// As três respostas sobre um item, separadas de propósito: quanto vale, quanto ajuda esta build e o que ainda dá para fazer nele.
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import type { Comparacao, OrigemItem, Preco } from '../../../../shared/tipos';
import { jaDitoNoImpacto } from '../../../../shared/impacto';
import { PctPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { VistaPreco } from '../features/precos-item';
import { Resultado } from './comparacao';
import { PotencialCraft } from './craft';
import { Impacto } from './impacto';

export type AbaItem = 'valor' | 'build' | 'craft';
@Component({
  selector: 'f-avaliacao', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Impacto, PctPipe, VistaPreco, Resultado, PotencialCraft],
  template: `
    @if (abas().length > 1) { <nav class="abas" role="tablist" aria-label="O que saber deste item">@for (a of abas(); track a[0]) { <button role="tab" [attr.aria-selected]="aba() === a[0]" (click)="abre(a[0])">{{ a[1] }}</button> }</nav> }
    @switch (aba()) {
      @case ('valor') {
        @if (naBuild(); as o) { <section class="nb"><div class="lin2"><span class="sob">Se você usar</span><b class="num" [class]="tom(o.veredito.pontos)">{{ o.veredito.pontos | pct }}</b><button class="leve" (click)="abre('build')">Comparar</button></div>
          @for (q of outros(o.veredito.quebra); track q) { <p class="perda">{{ q }}</p> }<f-impacto [antes]="c()!.antes" [depois]="o.novo" [so]="true" /></section> }
        @if (p(); as x) { <f-vista-preco [preco]="x" [origem]="origem()" [noJogo]="noJogo()" /> } @else { <p class="fraco">{{ falha() || 'Lendo o item.' }}</p> } }
      @case ('build') { @if (c(); as x) { @if (x.op.length) { <f-resultado [comp]="x" [origem]="origem()" [mini]="noJogo()" (usar)="usa(x, $event)" (guardar)="loja.tenta('historico.guarda', { raw: x.raw, slot: $event, preco: x.preco }, '', guardou)" /> } @else { <p class="fraco">Esta peça não entra em nenhum espaço da build.</p> } } @else { <p class="fraco">{{ falha() || 'Fazendo a conta.' }}</p> } }
      @case ('craft') { @if (raw(); as x) { <f-craft [raw]="x" [slot]="slot()" [preco]="p()" /> } @else { <p class="fraco">{{ falha() || 'Lendo o item.' }}</p> } }
    }`,
  styles: ':host { display: grid; gap: 12px; align-content: start; min-width: 0; } .nb { display: grid; gap: 8px; p { margin: 0; font-weight: 600; } } .lin2 { display: flex; align-items: center; gap: 10px; .leve { margin-left: auto; } }',
})
export class Avaliacao {
  protected readonly loja = inject(Loja);
  /** o item como foi copiado, ou o texto do Path of Building */
  readonly texto = input.required<string>();
  readonly slots = input<string[] | undefined>();
  /** sobe quando a pessoa pede de novo com o mesmo texto */
  readonly vez = input(0);
  readonly inicio = input<AbaItem>('build');
  readonly comp = input<Comparacao | null>(null);
  readonly preco = input<Preco | null>(null);
  readonly origem = input<OrigemItem | null>(null);
  readonly noJogo = input(false);
  protected readonly aba = linkedSignal((): AbaItem => { this.texto(); this.vez(); return this.inicio(); });
  protected readonly c = linkedSignal((): Comparacao | null => { this.texto(); this.slots(); this.vez(); return this.comp(); });
  private readonly liga = computed(() => this.loja.e().mercado?.liga ?? '');
  /** Outra liga, outro preço: o que estava na tela é consultado de novo. */
  protected readonly p = linkedSignal<{ texto: string; vez: number; veio: Preco | null; liga: string }, Preco | null>({
    source: () => ({ texto: this.texto(), vez: this.vez(), veio: this.preco(), liga: this.liga() }),
    computation: (s, antes) => (antes?.source.liga && antes.source.liga !== s.liga && antes.source.texto === s.texto ? null : s.veio),
  });
  private readonly build = computed(() => this.loja.e().perfil?.id ?? '');
  protected readonly falha = signal('');
  protected readonly raw = computed(() => this.c()?.raw ?? this.p()?.raw ?? '');
  protected readonly slot = computed(() => this.c()?.op[0]?.slot ?? '');
  /** O que o Path of Building não conhece, como waystone e gema, só tem valor de mercado. */
  protected readonly abas = computed((): [AbaItem, string][] => (this.p() && !this.p()!.naBuild ? [['valor', 'Valor de mercado']] : [['valor', 'Valor de mercado'], ['build', 'Na sua build'], ['craft', 'Potencial de crafting']]));
  protected readonly guardou = (): string => 'Guardado no histórico.';
  constructor() {
    effect(() => { this.texto(); this.slots(); this.vez(); this.liga(); this.build(); const a = this.aba(); untracked(() => void this.carrega(a)); });
    // outro objetivo ou outra build: a comparação antiga não vale mais
    let feita = '';
    effect(() => { const k = `${this.vez()}|${this.texto()}|${this.build()}`; if (this.aba() !== 'valor' || !this.p()?.naBuild || !this.build() || this.c()) return; untracked(() => { if (feita !== k) { feita = k; void this.compara(); } }); });
    let antes = '';
    effect(() => { const p = this.loja.e().perfil, k = JSON.stringify([p?.objetivo, this.loja.aj().regua, this.loja.conta()?.dps, this.loja.conta()?.ficha['TotalEHP']]); untracked(() => { if (antes && antes !== k && this.c() && !this.loja.e().calculando) { void this.compara(); } antes = k; }); });
  }
  protected readonly tom = tom;
  /** Quem olha o preço também precisa ver, sem trocar de aba, o que a peça faz com a build. */
  protected readonly naBuild = computed(() => (this.p()?.naBuild ? (this.c()?.op[0] ?? null) : null));
  protected outros(l: string[]): string[] { return l.filter((q) => !jaDitoNoImpacto(q)); }
  protected abre(a: AbaItem): void { this.aba.set(a); }
  private pedido(): { texto: string } | { raw: string } { const t = this.texto(); return /^-{8}/m.test(t) ? { texto: t } : { raw: t }; }
  private async carrega(a: AbaItem): Promise<void> {
    this.falha.set('');
    if (a === 'valor' ? this.p() : a === 'build' ? this.c() : this.raw()) return;
    if (a === 'build' && !this.loja.e().perfil) { this.falha.set('Carregue uma build em Builds salvas para comparar.'); return; }
    if (a === 'build' || (a === 'craft' && this.loja.e().perfil)) return this.compara();
    const t = this.texto(), r = await this.loja.tenta('preco.consulta', { texto: t }, 'Lendo o item');
    if (t !== this.texto()) return;
    if (r) this.p.set(r); else this.falha.set('Não foi possível ler este item.');
    if (r && !r.naBuild) this.aba.set('valor');
  }
  private pedida = 0;
  private async compara(): Promise<void> {
    const t = this.texto(), s = this.slots(), vez = ++this.pedida, velha = () => t !== this.texto() || vez !== this.pedida;
    let erro = '';
    const r = await this.loja.pede('item.compara', { ...this.pedido(), ...(s?.length ? { slots: s } : {}) }).catch((e: Error) => { erro = e.message; return null; });
    if (velha()) return;
    if (r) { this.c.set(r); this.falha.set(''); return; }
    // waystone, gema e moeda não entram em build nenhuma, mas têm preço
    const p = await this.loja.pede('preco.consulta', { texto: t }).catch(() => null);
    if (velha()) return;
    if (p) this.p.set(p);
    if (p && !p.naBuild) this.aba.set('valor'); else this.falha.set(erro);
  }
  protected usa(c: Comparacao, slot: string): void { void this.loja.tenta('build.veste', { slot, raw: c.raw }, '', () => `${c.item.nomePt} entrou na build. Dá para desfazer em Builds salvas.`); }
}
