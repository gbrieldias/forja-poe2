// Potencial de crafting: o que a peça ainda aceita. Só fatos dos dados do Path of Building; chance e custo ele não calcula.
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { pontos } from '../../../../shared/objetivos';
import type { Craft, Preco, Rende } from '../../../../shared/tipos';
import { PctPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte } from './arte';

type Tipo = 'Prefix' | 'Suffix';
@Component({
  selector: 'f-craft', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, PctPipe],
  template: `
    @if (c(); as c) {
      <section class="quadro"><header><h2>Potencial de crafting</h2><b class="marca" [class]="resumo().tom">{{ resumo().texto }}</b></header>
        @if (c.limite.Prefix || c.limite.Suffix || c.rara) {
          <div class="vagas">@for (t of tipos; track t[0]) { <div><span class="fraco">{{ t[1] }}</span><span class="casas" [attr.aria-label]="c.usados[t[0]] + ' de ' + c.limite[t[0]] + ' usados'">@for (n of conta(maior(t[0])); track n) { <i [class.cheia]="n < c.usados[t[0]]" [class.depois]="n >= c.limite[t[0]]"></i> }</span><span class="num">{{ diz(livres(t[0])) }}@if (c.rara) { agora, <b>{{ depois(t[0]) }}</b> virando rara }</span></div> }</div>
          @if (c.rara && c.rar === 'MAGIC') { <p class="aux">Peça mágica aceita 1 prefixo e 1 sufixo. Rara, aceita {{ c.rara }} de cada.</p> }
          @if (c.incertas) { <p class="alerta aux">{{ c.incertas === 1 ? 'Um atributo não foi reconhecido' : c.incertas + ' atributos não foram reconhecidos' }} como prefixo ou sufixo, então pode haver menos espaço livre do que parece.</p> }
        }
        @if (c.familias && c.rar !== 'UNIQUE' && c.ilvl) { <p class="nivel">Item de nível <b class="num">{{ c.ilvl }}</b>: {{ c.ilvl >= c.topo ? 'todos os atributos podem vir no melhor tier.' : c.noTopo + ' dos ' + c.familias + ' tipos de atributo podem vir no melhor tier. Do nível ' + c.topo + ' em diante, todos podem.' }}</p> }
        @if (c.mods.length) { <table class="num"><thead><tr><th>Atributo</th><th>Lugar</th><th class="n">Tier</th><th class="n">Melhor neste item</th></tr></thead><tbody>@for (m of c.mods; track $index) { <tr><td>{{ m.pt || m.t }}</td><td class="fraco">{{ m.tipo === 'Prefix' ? 'prefixo' : 'sufixo' }}</td><td class="n" [class.ganho]="m.tier === 1">T{{ m.tier }}</td><td class="n fraco">T{{ m.melhor }}</td></tr> }</tbody></table> }
        <ul class="acoes">@for (a of acoes(); track a) { <li>@if (orbe(a); as o) { <f-arte [peca]="{ nome: o }" [t]="24" /> }<span>{{ a }}</span></li> }</ul>
      </section>
      @if (!loja.simples() && slot() && (depois('Prefix') > 0 || depois('Suffix') > 0) && !preso()) {
        <section class="quadro"><header><h2>O que mais ajudaria num espaço livre</h2>@for (t of tipos; track t[0]) { @if (depois(t[0]) > 0) { <button class="bt" [disabled]="!!loja.ocupado()" (click)="cabe(t[0])">{{ t[0] === 'Prefix' ? 'Prefixo' : 'Sufixo' }}</button> } }</header>
          @if (lista(); as l) { <table class="num zebra"><tbody>@for (r of l; track $index) { <tr><td>{{ r.x.pt || r.x.t }}</td><td class="n" [class]="tom(r.p)">{{ r.p | pct }}</td></tr> } @empty { <tr><td class="fraco">Nenhum atributo livre melhora o objetivo escolhido.</td></tr> }</tbody></table> }
          @else { <p class="fraco">Testa na build cada atributo que ainda cabe, num valor médio, e ordena pelo objetivo escolhido.</p> }</section>
      }
    } @else if (erro()) { <section class="quadro"><p class="fraco">{{ erro() }}</p></section> } @else { <section class="quadro"><p class="fraco" role="status">Lendo a peça.</p></section> }`,
  styles: `:host { display: grid; gap: 12px; } .quadro { display: grid; gap: 10px; > header { margin-bottom: 0; } }
    .vagas { display: grid; gap: 4px; > div { display: grid; grid-template-columns: 74px auto 1fr; gap: 12px; align-items: center; } } .casas { display: flex; gap: 4px; i { width: 26px; height: 10px; border: 1px solid var(--linha-2); border-radius: 3px; background: var(--campo); &.cheia { background: var(--cobre); border-color: var(--cobre); } &.depois { border-style: dashed; background: none; } } }
    .acoes { li { display: flex; align-items: center; gap: 9px; } display: grid; gap: 5px; border-top: 1px solid var(--linha); padding-top: 9px; } .nivel { max-width: 72ch; }`,
})
export class PotencialCraft {
  protected readonly loja = inject(Loja);
  readonly raw = input.required<string>();
  /** espaço da build em que a peça entraria; vazio: só os fatos da peça */
  readonly slot = input('');
  readonly preco = input<Preco | null>(null);
  protected readonly c = signal<Craft | null>(null); protected readonly erro = signal('');
  private readonly achados = signal<Rende[] | null>(null);
  protected readonly tom = tom;
  protected readonly tipos: [Tipo, string][] = [['Prefix', 'Prefixos'], ['Suffix', 'Sufixos']];
  protected readonly lista = computed(() => { const l = this.achados(), o = this.loja.objetivo(); return l && l.map((x) => ({ x, p: pontos(x.v, o) })).filter((x) => x.p > 0.05).sort((a, b) => b.p - a.p).slice(0, 8); });
  /** o que foi testado só vale para este espaço, nesta build, com esta conta */
  private readonly deQuem = computed(() => JSON.stringify([this.raw(), this.slot(), this.loja.e().perfil?.id, this.loja.conta()?.dps]));
  constructor() { effect(() => { this.deQuem(); untracked(() => this.achados.set(null)); }); effect(() => { const raw = this.raw(); untracked(() => { this.c.set(null); this.achados.set(null); this.erro.set(''); void this.loja.pede('item.craft', { raw }).then((c) => { if (this.raw() === raw) this.c.set(c); }, (e: Error) => { if (this.raw() === raw) this.erro.set(e.message); }); }); }); }
  protected orbe(t: string): string { return /^(Orb of \w+|\w+ Orb)\b/.exec(t)?.[1] ?? ''; }
  protected conta(n: number): number[] { return Array.from({ length: n }, (_, i) => i); }
  protected livres(t: Tipo): number { const c = this.c(); return c ? Math.max(0, c.limite[t] - c.usados[t]) : 0; }
  /** Quantos ainda entram depois que ela virar rara; numa rara, o mesmo que agora. */
  protected depois(t: Tipo): number { const c = this.c(); return c?.rara ? Math.max(0, c.rara - c.usados[t]) : this.livres(t); }
  protected maior(t: Tipo): number { const c = this.c()!; return Math.max(c.rara ?? 0, c.limite[t]); }
  protected diz(n: number): string { return n === 0 ? 'nenhum livre' : n === 1 ? '1 livre' : `${n} livres`; }
  protected readonly preso = computed(() => !!this.c()?.corrompido || !!this.preco()?.espelhado);
  protected readonly resumo = computed(() => {
    const c = this.c()!, n = this.livres('Prefix') + this.livres('Suffix');
    if (this.preso()) return { texto: c.corrompido ? 'Corrompido' : 'Espelhado', tom: 'perda' };
    if (c.rar === 'UNIQUE') return { texto: 'Único', tom: '' };
    if (c.rar === 'NORMAL') return { texto: 'Base sem atributos', tom: 'ganho' };
    if (c.rara) { const d = this.depois('Prefix') + this.depois('Suffix'); return { texto: `Cabem mais ${d}, virando rara`, tom: 'ganho' }; }
    return n ? { texto: n === 1 ? '1 espaço livre' : `${n} espaços livres`, tom: 'ganho' } : { texto: 'Sem espaço livre', tom: 'alerta' };
  });
  protected readonly acoes = computed((): string[] => {
    const c = this.c()!, n = this.livres('Prefix') + this.livres('Suffix');
    if (c.corrompido) return ['Peça corrompida: as moedas comuns de crafting não mudam mais os atributos dela.'];
    if (this.preco()?.espelhado) return ['Peça espelhada: ela não pode mais ser modificada.'];
    if (c.rar === 'UNIQUE') return ['Os atributos de um único são sempre os mesmos. Divine Orb sorteia de novo os valores dentro da faixa.'];
    if (c.rar === 'NORMAL') return ['Orb of Transmutation deixa a peça mágica, com 1 atributo.', ...(c.podeRaro ? ['Orb of Alchemy deixa a peça rara, com 4 atributos.'] : [])];
    if (c.rar === 'MAGIC') return [...(n ? ['Orb of Augmentation põe 1 atributo no espaço livre.'] : []), ...(c.podeRaro ? ['Regal Orb deixa a peça rara e põe mais 1 atributo.', `Exalted Orb, depois de rara, põe 1 por vez até ${c.rara} prefixos e ${c.rara} sufixos.`] : []), 'Divine Orb sorteia de novo os valores dentro da faixa.'];
    return [n ? 'Exalted Orb põe 1 atributo sorteado num espaço livre.' : 'Orb of Annulment tira 1 atributo sorteado e abre espaço.', 'Chaos Orb troca 1 atributo sorteado por outro.', 'Divine Orb sorteia de novo os valores dentro da faixa.'];
  });
  protected async cabe(tipo: Tipo): Promise<void> { const raw = this.raw(), de = this.deQuem(), l = await this.loja.tenta('item.cabe', { slot: this.slot(), raw, tipo, nivel: this.c()!.ilvl || this.loja.nivel() }, 'Testando cada atributo'); if (l && this.deQuem() === de) this.achados.set(l); }
}
