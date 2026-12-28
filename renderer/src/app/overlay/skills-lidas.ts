// As habilidades lidas do painel do jogo, com os suportes de cada uma. O desenho de um suporte é o mesmo nos graus I, II e III, então o grau é a pessoa que confere.
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import type { EncaixeLido, GemaLista, SkillLida } from '../../../../shared/tipos';
import { NumPipe } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte } from '../shared/arte';

@Component({
  selector: 'f-skills-lidas', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, NumPipe],
  template: `<ul class="linhas">@for (s of skills(); track s.en) { <li><f-arte [gema]="{ nome: s.en, suporte: s.suporte }" [t]="32" /><span class="cresce">{{ s.nome }}@if (s.certeza < 2) { <span class="alerta aux"> não tenho certeza</span> }</span><span class="num fraco">{{ s.valores['nivel'] ? 'nível ' + s.valores['nivel'] : '' }}@if (s.valores['dps']; as d) {, {{ d | num }} DPS}</span>
      @if (s.encaixes?.length) { <div class="sups">@for (e of s.encaixes; track $index; let i = $index) { @let u = usa(s, i, e); <label [class.falta]="!u">@if (e.img) { <img [src]="e.img" width="30" height="30" alt="Como aparece no jogo"> }@if (u) { <f-arte [gema]="{ nome: u, suporte: true }" [t]="24" /> }@if (e.certo && e.op.length === 1) { <span>{{ pt(u) }}</span> } @else { <select [attr.aria-label]="'Suporte ' + (i + 1) + ' de ' + s.nome" (change)="muda(s, i, $any($event.target).value)"><option value="" [selected]="!u">{{ e.certo ? 'Nenhum' : 'Qual é este?' }}</option>
        @if (e.certo) { @for (n of e.op; track n) { <option [value]="n" [selected]="n === u">{{ pt(n) }}</option> } } @else { <optgroup label="Mais parecidos">@for (n of e.op; track n) { <option [value]="n" [selected]="n === u">{{ pt(n) }}</option> }</optgroup><optgroup [label]="servem()[s.en]?.length ? 'Todos que combinam' : 'Todos os suportes'">@for (g of outros(s.en, e); track g.en) { <option [value]="g.en" [selected]="g.en === u">{{ g.pt }}</option> }</optgroup> }</select> }</label> }</div> }</li> }</ul>
    @if (duvidas(); as n) { <p class="alerta">{{ n === 1 ? '1 suporte ficou' : n + ' suportes ficaram' }} em dúvida. Escolha pelo desenho, ou siga sem {{ n === 1 ? 'ele' : 'eles' }}.</p> }
    @if (temGrau()) { <p class="aux">Os graus I, II e III têm o mesmo desenho no jogo. Confira os que estão em lista.</p> }
    @if (cortadas(); as n) { <p class="aux">{{ n === 1 ? 'Os suportes de 1 habilidade não apareceram' : 'Os suportes de ' + n + ' habilidades não apareceram' }} inteiros na tela. Role a lista no jogo e aperte de novo para ler o resto.</p> }
    <button class="bt prim" [disabled]="!!loja.ocupado()" (click)="aplica()">Usar estas habilidades na build</button>`,
  styles: `:host { display: grid; gap: 10px; justify-items: start; width: 100%; } ul { width: 100%; } li { flex-wrap: wrap; } .sups { display: flex; flex-wrap: wrap; gap: 6px 10px; flex-basis: 100%; padding-left: 42px; } label { display: flex; align-items: center; gap: 6px; font-size: 13px; } img { border-radius: 50%; } select { min-height: 26px; max-width: 200px; padding-block: 1px; font-size: 13px; } .falta select { border-color: var(--alerta); } p { margin: 0; }`,
})
export class SkillsLidas {
  protected readonly loja = inject(Loja);
  readonly skills = input.required<SkillLida[]>();
  private readonly gemas = signal<GemaLista[]>([]);
  private readonly por = computed(() => new Map(this.gemas().map((g) => [g.en, g])));
  private readonly servem = signal<Record<string, string[]>>({});
  private readonly escolha = signal<Record<string, string>>({});
  protected readonly duvidas = computed(() => this.conta((s, i, e) => !e.certo && !this.usa(s, i, e)));
  protected readonly temGrau = computed(() => this.conta((_s, _i, e) => e.certo && e.op.length > 1) > 0);
  protected readonly cortadas = computed(() => { const l = this.skills().filter((s) => !s.suporte); return l.some((s) => s.encaixes) ? l.filter((s) => !s.encaixes).length : 0; });
  constructor() {
    void this.loja.pede('gemas.lista', null).then((l) => this.gemas.set(l));
    effect(() => {
      const l = this.skills();
      untracked(() => { this.escolha.set({}); for (const s of l) if (s.encaixes?.some((e) => !e.certo)) void this.loja.pede('jogo.suportes', { en: s.en }).then((r) => this.servem.update((x) => ({ ...x, [s.en]: r })), () => undefined); });
    });
  }
  private conta(f: (s: SkillLida, i: number, e: EncaixeLido) => boolean): number { return this.skills().reduce((t, s) => t + (s.encaixes ?? []).filter((e, i) => f(s, i, e)).length, 0); }
  protected pt(en: string): string { return this.por().get(en)?.pt ?? en; }
  protected usa(s: SkillLida, i: number, e: EncaixeLido): string { return this.escolha()[`${s.en}|${i}`] ?? e.usa; }
  protected muda(s: SkillLida, i: number, n: string): void { this.escolha.update((x) => ({ ...x, [`${s.en}|${i}`]: n })); }
  protected outros(en: string, e: EncaixeLido): GemaLista[] { const v = this.servem()[en]; /* só dá para saber o que combina com habilidade que já está na build */ return (v?.length ? v.flatMap((n) => this.por().get(n) ?? []) : this.gemas().filter((g) => g.sup)).filter((g) => !e.op.includes(g.en)).sort((a, b) => a.pt.localeCompare(b.pt)); }
  protected aplica(): void {
    const skills = this.skills().map((s) => (s.encaixes ? { ...s, suportes: [...new Set(s.encaixes.map((e, i) => this.usa(s, i, e)).filter(Boolean))], encaixes: undefined } : s));
    void this.loja.tenta('leitura.skills', { skills }, '', (r) => r.texto);
  }
}
