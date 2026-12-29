import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import type { Fase, Gema, PecaRef } from '../../../../shared/tipos';
import { Loja } from '../core/loja';
import { Arte } from '../shared/arte';
import { ComDica } from '../shared/dica';
import { Falta, NomePeca } from '../shared/pecas';
import { conta } from '../../../../shared/texto';

const skills = (f: Fase) => new Map(f.grupos.filter((g) => !g.fonte).flatMap((g) => { const s = g.gemas.find((x) => !x.suporte); return s ? [[s.nome, { g: s, sup: g.gemas.filter((x) => x.suporte) }] as const] : []; }));
interface Muda { gemas: Gema[]; em?: Gema }
/** O que muda de uma fase para a seguinte, só com o que o guia traz. */
export function passo(a: Fase | null, b: Fase): { entra: Muda[]; sai: Muda[]; pecas: PecaRef[]; sobem: number; descem: number } {
  const x = a ? skills(a) : new Map<string, { g: Gema; sup: Gema[] }>(), y = skills(b), entra: Muda[] = [], sai: Muda[] = [];
  for (const [n, s] of y) {
    const v = x.get(n);
    if (!v) entra.push({ gemas: [s.g, ...s.sup] });
    else { const m = s.sup.filter((g) => !v.sup.some((h) => h.nome === g.nome)), t = v.sup.filter((g) => !s.sup.some((h) => h.nome === g.nome)); if (m.length) entra.push({ gemas: m, em: s.g }); if (t.length) sai.push({ gemas: t, em: s.g }); }
  }
  for (const [n, s] of x) if (!y.has(n)) sai.push({ gemas: [s.g] });
  const p = new Set(a?.pecas.map((q) => q.slot + q.nome)), na = new Set(a?.passivas?.nos), nb = new Set(b.passivas?.nos);
  return { entra, sai, pecas: b.pecas.filter((q, i, l) => q.rar === 'UNIQUE' && !p.has(q.slot + q.nome) && l.findIndex((y) => y.nome === q.nome) === i), sobem: [...nb].filter((n) => !na.has(n)).length, descem: [...na].filter((n) => !nb.has(n)).length };
}
@Component({
  selector: 'f-vista-fases', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, ComDica, NomePeca, NgTemplateOutlet],
  template: `
    <ng-template #muda let-m><span class="gs">@for (g of m.gemas; track g.nome; let i = $index) { <span class="chip" [fDica]="{ gema: g }"><f-arte [gema]="g" [t]="g.suporte ? 24 : 32" />{{ g.pt }}</span>@if (!g.suporte && m.gemas.length > 1) { <span class="fraco">com</span> } }@if (m.em; as e) { <span class="fraco">em</span><span class="chip" [fDica]="{ gema: e }"><f-arte [gema]="e" [t]="24" />{{ e.pt }}</span> }</span></ng-template>
    <ol class="quadro">@for (f of fases(); track f.f.id; let i = $index) { <li><button [attr.aria-pressed]="i === loja.e().fase" (click)="loja.tenta('ref.fase', { i })"><span class="num">{{ i + 1 }}</span><b class="cresce">{{ f.f.titulo || 'Fase ' + (i + 1) }}</b>@if (i === loja.e().faseSugerida) { <small class="marca ganho">seu nível</small> } @else if (f.f.nivel) { <small class="fraco num">nível {{ f.f.nivel }}</small> }</button></li> }</ol>
    @if (fases()[loja.e().fase]; as f) {
      <section class="quadro"><header><h2>{{ f.f.titulo || 'Fase ' + (loja.e().fase + 1) }}</h2><span class="aux num">@if (f.p.sobem || f.p.descem) { {{ conta(f.p.sobem, 'passiva', 'passivas') }} para pegar{{ f.p.descem ? ', ' + f.p.descem + ' para tirar' : '' }} }</span></header>
        <div class="corpo">
          @if (f.p.entra.length) { <div><h3>{{ loja.e().fase ? 'Entra' : 'Começa com' }}</h3><ul>@for (t of f.p.entra; track $index) { <li class="mais"><ng-container *ngTemplateOutlet="muda; context: { $implicit: t }" /></li> }</ul></div> }
          @if (f.p.sai.length) { <div><h3>Sai</h3><ul>@for (t of f.p.sai; track $index) { <li class="menos"><ng-container *ngTemplateOutlet="muda; context: { $implicit: t }" /></li> }</ul></div> }
          @if (f.p.pecas.length) { <div><h3>Peças únicas novas</h3><ul>@for (t of f.p.pecas; track $index) { <li class="mais"><f-nome-peca [p]="t" [nome]="t.nome" [sob]="t.basePt" [t]="40" [fDica]="{ peca: t, slot: t.slot }" /></li> }</ul></div> }
          @if (!f.p.entra.length && !f.p.sai.length && !f.p.pecas.length) { <p class="fraco">{{ f.p.sobem || f.p.descem ? 'Só as passivas mudam nesta fase.' : 'Igual à anterior em gemas, peças únicas e passivas.' }}</p> }
        </div>
        @if (f.f.notas) { <details><summary>Notas do autor</summary><p class="copia nota">{{ f.f.notas }}</p></details> }
      </section> }`,
  styles: `
    :host { display: grid; gap: 12px; align-items: start; container-type: inline-size; grid-template-columns: minmax(0, 1fr); }
    @media (min-width: 900px) { :host { grid-template-columns: 300px minmax(0, 1fr); } }
    ol { padding: 6px; } ol button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 34px; padding: 2px 10px; background: none; border: 0; border-radius: 4px; text-align: left; > .num { width: 18px; color: var(--apagado); text-align: right; } b { font-weight: 500; } &:hover { background: var(--passa); } &[aria-pressed='true'] { background: var(--marcado); color: var(--titulo); > .num { color: var(--ouro-claro); } } }
    .gs { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; .chip { padding: 2px 8px 2px 3px; } } .corpo { display: grid; gap: 12px 28px; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); li { position: relative; padding: 4px 0 4px 16px; &::before { position: absolute; left: 0; top: 8px; } } .mais::before { content: '+'; color: var(--ganho); } .menos::before { content: '−'; color: var(--perda); } }
    details { margin-top: 12px; } summary { cursor: pointer; color: var(--ouro-claro); } .nota { white-space: pre-line; margin-top: 6px; color: var(--texto-2); max-width: 90ch; }`,
})
export class VistaFases { protected readonly loja = inject(Loja); protected readonly conta = conta; protected readonly fases = computed(() => { const l = this.loja.e().referencia?.fases ?? []; return l.map((f, i) => ({ f, p: passo(l[i - 1] ?? null, f) })); }); }
@Component({
  selector: 'f-progressao', changeDetection: ChangeDetectionStrategy.OnPush, imports: [VistaFases, Falta],
  template: `<div class="pag"><div class="topo"><div><h1>Fases</h1><p>As fases que o autor separou em {{ loja.e().referencia?.nome ?? 'um guia' }}, e o que muda em cada uma.</p></div></div>
    @if (loja.e().referencia; as r) { @if (r.fases.length === 1) { <p class="faixa">Esta referência só tem uma fase.</p> }<f-vista-fases /> } @else { <f-falta titulo="Nenhuma build de referência" texto="Escolha um guia com fases para ver o caminho dele." botao="Escolher referência" rota="/referencia" /> }</div>`,
})
export class Progressao { protected readonly loja = inject(Loja); }
