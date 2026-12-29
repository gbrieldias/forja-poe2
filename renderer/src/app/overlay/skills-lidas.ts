// As habilidades lidas do painel do jogo, com os suportes de cada uma. O desenho de um suporte é o mesmo nos graus I, II e III, então o grau é a pessoa que confere.
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import type { EncaixeLido, GemaLista, SkillLida } from '../../../../shared/tipos';
import { NumPipe, inteiro, num } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte } from '../shared/arte';
import { procuraNome } from '../../../../shared/procura';

@Component({
  selector: 'f-skills-lidas', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, NumPipe],
  template: `<ul class="linhas">@for (s of skills(); track s.en) { <li><f-arte [gema]="{ nome: s.en, suporte: s.suporte }" [t]="32" /><span class="cresce">{{ s.nome }}@if (s.certeza < 2) { <span class="alerta aux"> leitura incerta</span> }</span>@if (!s.suporte) { <span class="vals num">
        <label [class.falta]="valor(s, 'nivel') == null">Nível<input type="number" min="1" max="40" [value]="valor(s, 'nivel') ?? ''" placeholder="?" (change)="poe(s, 'nivel', $any($event.target), 1, 40)"></label>
        <label>Qualidade<input type="number" min="0" max="100" [value]="valor(s, 'qualidade') ?? ''" placeholder="0" (change)="poe(s, 'qualidade', $any($event.target), 0, 100)">%</label>
        @if (s.valores['dps']; as d) { <label>DPS<input class="dps" type="text" inputmode="numeric" [value]="valor(s, 'dps') ?? d | num" (change)="poe(s, 'dps', $any($event.target), 1, 1e12)"></label> }</span> }
      @if (s.encaixes?.length) { <div class="sups">@for (e of s.encaixes; track $index; let i = $index) { @let u = usa(s, i, e); <div class="sup" [class.falta]="!u">@if (e.img) { <img [src]="e.img" width="30" height="30" alt="Como aparece no jogo"> }@if (u) { <f-arte [gema]="{ nome: u, suporte: true }" [t]="24" /> }<button type="button" class="abre" [attr.aria-expanded]="aberto() === s.en + '|' + i" [attr.aria-label]="'Suporte ' + (i + 1) + ' de ' + s.nome + ': ' + (u ? pt(u) : 'escolher')" (click)="abre(s, i)">{{ u ? pt(u) : e.certo ? 'Nenhum' : 'Qual é este?' }}</button></div> }</div>
        @for (e of s.encaixes; track $index; let i = $index) { @if (aberto() === s.en + '|' + i) { <div class="escolhe">
          <input #campo type="text" placeholder="Digite o nome do suporte" aria-label="Procurar suporte" [value]="busca()" (input)="busca.set($any($event.target).value)" (keydown.enter)="$event.stopPropagation(); primeiro(s, i, e)" (keydown.escape)="$event.stopPropagation(); fecha()">
          <ul class="ops">@for (n of opcoes(s, i, e); track n) { <li><button type="button" [attr.aria-pressed]="n === usa(s, i, e)" (mousedown)="$event.preventDefault()" (click)="muda(s, i, n)"><f-arte [gema]="{ nome: n, suporte: true }" [t]="24" /><span>{{ pt(n) }}@if (outro(n); as x) { <small class="aux"> {{ x }}</small> }</span></button></li> } @empty { <li class="fraco">Nenhum suporte com esse nome.</li> }</ul>
          <button type="button" class="leve" (mousedown)="$event.preventDefault()" (click)="muda(s, i, '')">Deixar sem</button></div> } } }</li> }</ul>
    <p class="aux">Confira o nível e o DPS com o painel do jogo e corrija aqui o que estiver diferente. A qualidade não aparece no painel: ela está na gema.</p>
    @if (semNivel(); as n) { <p class="alerta">{{ n === 1 ? 'O nível de 1 habilidade' : 'O nível de ' + n + ' habilidades' }} não foi lido. Digite o que o jogo mostra.</p> }
    @if (duvidas(); as n) { <p class="alerta">{{ n === 1 ? '1 suporte ficou' : n + ' suportes ficaram' }} em dúvida. Diga qual é, uma vez só: a Forja guarda o desenho e reconhece os iguais, aqui e nas próximas leituras.</p> }
    @if (temGrau()) { <p class="aux">Os graus I, II e III têm o mesmo desenho no jogo. Clique no nome para trocar o grau, ou o suporte.</p> }
    @if (cortadas(); as n) { <p class="aux">{{ n === 1 ? 'Os suportes de 1 habilidade não apareceram' : 'Os suportes de ' + n + ' habilidades não apareceram' }} inteiros na tela. Role a lista no jogo e aperte de novo para ler o resto.</p> }
    <button class="bt prim" [disabled]="!!loja.ocupado()" (click)="aplica()">Usar estas habilidades na build</button>`,
  styles: `.vals { display: flex; flex-wrap: wrap; gap: 4px 12px; label { display: flex; align-items: center; gap: 5px; font-size: 13px; color: var(--texto-2); } input { width: 52px; min-height: 26px; } .dps { width: 92px; } .falta input { border-color: var(--alerta); } } :host { display: grid; gap: 10px; justify-items: start; width: 100%; } ul { width: 100%; } li { flex-wrap: wrap; } .sups { display: flex; flex-wrap: wrap; gap: 6px 10px; flex-basis: 100%; padding-left: 42px; } .sup { display: flex; align-items: center; gap: 6px; font-size: 13px; } img { border-radius: 50%; }
    .abre { min-height: 26px; padding: 1px 24px 1px 8px; font-size: 13px; text-align: left; border: 1px solid var(--linha-2); border-radius: var(--raio); background: var(--campo) var(--seta) right 6px center no-repeat; &:hover { border-color: var(--linha-3); } } .falta .abre { border-color: var(--alerta); }
    .escolhe { display: grid; gap: 6px; flex-basis: 100%; padding: 8px; margin-left: 42px; border: 1px solid var(--linha-2); border-radius: var(--raio); } .ops { display: grid; max-height: 230px; overflow: auto; margin: 0; padding: 0; list-style: none; button { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 32px; padding: 2px 6px; border: 0; border-radius: 4px; background: none; text-align: left; &:hover { background: var(--passa); } &[aria-pressed='true'] { background: var(--marcado); } } } .ops li { display: block; padding: 0; border: 0; } .escolhe .leve { justify-self: start; } p { margin: 0; }`,
})
export class SkillsLidas {
  protected readonly loja = inject(Loja);
  readonly skills = input.required<SkillLida[]>();
  private readonly gemas = signal<GemaLista[]>([]);
  private readonly por = computed(() => new Map(this.gemas().map((g) => [g.en, g])));
  private readonly servem = signal<Record<string, string[]>>({});
  private readonly escolha = signal<Record<string, string>>({});
  /** O que a pessoa corrigiu na leitura: "Ice Shot|nivel" -> valor. */
  private readonly mao = signal<Record<string, number>>({});
  protected readonly semNivel = computed(() => this.skills().filter((s) => !s.suporte && this.valor(s, 'nivel') == null).length);
  protected readonly aberto = signal('');
  protected readonly busca = signal('');
  private readonly campo = viewChild<ElementRef<HTMLInputElement>>('campo');
  private vistos = new Map<string, string>();
  private lidos: Record<string, number | undefined> = {};
  protected readonly duvidas = computed(() => this.conta((s, i, e) => !e.certo && !this.usa(s, i, e)));
  protected readonly temGrau = computed(() => this.conta((_s, _i, e) => e.certo && e.op.length > 1) > 0);
  protected readonly cortadas = computed(() => { const l = this.skills().filter((s) => !s.suporte); return l.some((s) => s.encaixes) ? l.filter((s) => !s.encaixes).length : 0; });
  constructor() {
    void this.loja.pede('gemas.lista', null).then((l) => this.gemas.set(l), (e: Error) => this.loja.diz(e.message, 'perda'));
    effect(() => {
      const l = this.skills();
      untracked(() => { this.guarda(l); this.fecha(); });
    });
  }
  /** Leu de novo, com a lista rolada: o que a pessoa já tinha escolhido continua, se o encaixe mostra o mesmo desenho. */
  private guarda(l: SkillLida[]): void {
    const agora = new Map(l.flatMap((s) => (s.encaixes ?? []).map((e, i) => [`${s.en}|${i}`, e.op.join()] as [string, string]))), antes = this.vistos;
    this.escolha.update((x) => Object.fromEntries(Object.entries(x).filter(([k]) => agora.has(k) && agora.get(k) === antes.get(k))));
    this.vistos = agora;
    // correção à mão só continua se a foto nova leu o mesmo número
    const lidos = Object.fromEntries(l.flatMap((s) => (['nivel', 'qualidade', 'dps'] as const).map((k) => [`${s.en}|${k}`, s.valores[k]]))), era = this.lidos;
    this.mao.update((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k in lidos && lidos[k] === era[k])));
    this.lidos = lidos;
  }
  /** Só devolve quando a pessoa termina. */
  private teclado(o: 'pega' | 'devolve'): Promise<unknown> { return this.loja.pede('painel.teclado', { onde: 'painel', o }).catch(() => false); }
  protected abre(s: SkillLida, i: number): void {
    const k = `${s.en}|${i}`;
    if (this.aberto() === k) { this.fecha(); return; }
    this.busca.set(''); this.aberto.set(k);
    if (!this.servem()[s.en]) void this.loja.pede('jogo.suportes', { en: s.en }).then((r) => this.servem.update((x) => ({ ...x, [s.en]: r })), () => undefined);
    // já dá para digitar, sem outro clique
    void this.teclado('pega').then(() => this.campo()?.nativeElement.focus());
  }
  protected fecha(): void { this.aberto.set(''); this.busca.set(''); }
  protected opcoes(s: SkillLida, _i: number, e: EncaixeLido): string[] {
    const todos = [...e.op, ...this.outros(s.en, e).map((g) => g.en)];
    return this.busca().trim() ? procuraNome(todos.map((en) => ({ en, pt: this.por().get(en)?.jogo ?? en })), this.busca()).slice(0, 40).map((g) => g.en) : todos;
  }
  protected primeiro(s: SkillLida, i: number, e: EncaixeLido): void { const n = this.busca().trim() ? this.opcoes(s, i, e)[0] : ''; if (n) this.muda(s, i, n); }
  private conta(f: (s: SkillLida, i: number, e: EncaixeLido) => boolean): number { return this.skills().reduce((t, s) => t + (s.encaixes ?? []).filter((e, i) => f(s, i, e)).length, 0); }
  protected pt(en: string): string { return this.por().get(en)?.pt ?? en; }
  /** O nome no outro idioma, para achar o suporte de qualquer jeito. */
  protected outro(en: string): string { const g = this.por().get(en), x = g && (g.pt === en ? g.jogo : en); return x && x !== g?.pt ? x : ''; }
  protected usa(s: SkillLida, i: number, e: EncaixeLido): string { return this.escolha()[`${s.en}|${i}`] ?? e.usa; }
  protected muda(s: SkillLida, i: number, n: string): void {
    const e = s.encaixes![i], antes = this.usa(s, i, e), novo: Record<string, string> = { [`${s.en}|${i}`]: n };
    // o teclado fica no painel até a pessoa terminar: devolver a cada escolha tirava o painel da frente
    this.fecha();
    // só o grau mudou: o desenho estava certo, e outra habilidade pode usar outro grau
    if (e.amostra && n && !(e.certo && e.op.includes(n))) {
      // o mesmo desenho em outra habilidade é a mesma gema; o que a pessoa já escolheu diferente fica como está
      for (const o of this.skills()) o.encaixes?.forEach((z, k) => { if (z.igual === e.igual && z.amostra && ['', antes].includes(this.usa(o, k, z))) novo[`${o.en}|${k}`] = n; });
      void this.loja.pede('leitura.aprende', { en: n, amostra: e.amostra }).catch(() => undefined);
    }
    this.escolha.update((x) => ({ ...x, ...novo }));
  }
  protected outros(en: string, e: EncaixeLido): GemaLista[] { const v = this.servem()[en]; const cabe = new Set(v ?? []); /* o que combina vem antes, mas nenhum fica de fora: o Path of Building não conhece todas as combinações que o jogo aceita */ return this.gemas().filter((g) => g.sup && !e.op.includes(g.en)).sort((a, b) => Number(cabe.has(b.en)) - Number(cabe.has(a.en)) || a.pt.localeCompare(b.pt)); }
  /** O corrigido à mão, o lido na foto ou, na qualidade, a que a build já tem. */
  protected valor(s: SkillLida, k: 'nivel' | 'qualidade' | 'dps'): number | null { return this.mao()[`${s.en}|${k}`] ?? s.valores[k] ?? (k === 'qualidade' ? (this.loja.resumo()?.skills.find((x) => x.gema === s.en)?.qualidade ?? null) : null); }
  protected poe(s: SkillLida, k: 'nivel' | 'qualidade' | 'dps', c: HTMLInputElement, min: number, max: number): void {
    const v = k === 'dps' ? inteiro(c.value) : Number(c.value), n = this.valor(s, k);
    if (c.value.trim() === '' || !Number.isFinite(v) || v < min) { c.value = n == null ? '' : k === 'dps' ? num(n) : String(n); return; }
    const x = Math.min(max, Math.round(v)); c.value = k === 'dps' ? num(x) : String(x);
    this.mao.update((m) => ({ ...m, [`${s.en}|${k}`]: x }));
  }
  /** O que vai para a build: o corrigido entra por cima do lido. */
  private valores(s: SkillLida): Record<string, number> { const v = { ...s.valores }; for (const k of ['nivel', 'qualidade', 'dps'] as const) { const x = this.mao()[`${s.en}|${k}`]; if (x != null) v[k] = x; } return v; }
  protected aplica(): void {
    void this.teclado('devolve');
    const skills = this.skills().map((s) => ({ ...s, valores: this.valores(s) })).map((s) => (s.encaixes ? { ...s, suportes: [...new Set(s.encaixes.map((e, i) => this.usa(s, i, e)).filter(Boolean))], encaixes: undefined } : s));
    void this.loja.tenta('leitura.skills', { skills }, '', (r) => r.texto);
  }
}
