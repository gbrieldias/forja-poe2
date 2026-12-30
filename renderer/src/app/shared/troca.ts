import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { nomeLugar } from '../../../../shared/constantes';
import { nomeObjetivo } from '../../../../shared/objetivos';
import type { Comparacao } from '../../../../shared/tipos';
import { num, NumPipe, pct, PctPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { principalDe } from '../core/melhoria';
import { jaDitoNoImpacto } from '../../../../shared/impacto';
import { Arte, Moeda } from './arte';
import { Impacto } from './impacto';
import { SeloTela } from './pecas';

/** A troca em poucas linhas: a peça em uso, a nova, quanto a build ganha ou perde e o preço. Igual na janela e no painel do jogo. Os botões vêm de quem usa. */
@Component({
  selector: 'f-troca', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Impacto, Moeda, NumPipe, PctPipe, SeloTela],
  template: `
    @let o = op(); @let v = o.veredito; @let m = medida();
    <div class="alto"><span class="sob">Seu item</span><span class="aux">{{ nomeLugar(o) }}</span></div>
    <div class="it"><f-arte class="caixinha" [peca]="o.atual" [t]="66" /><div>@if (o.atual; as a) { <b [class]="a.rar">{{ a.nomePt }}</b> } @else { <b class="fraco">Nada equipado</b> }<span class="num">{{ m.texto(comp().antes) }}</span></div></div>
    <hr>
    <div class="alto"><span class="sob">Novo item</span><f-selo [selo]="v.selo" [nome]="v.nome" /></div>
    <div class="it"><f-arte class="caixinha" [peca]="comp().item" [t]="66" /><div><b [class]="comp().item.rar">{{ comp().item.nomePt }}</b><span class="num">{{ m.texto(o.novo) }}</span></div></div>
    <div class="saldo num"><strong [class]="tom(v.pontos)">{{ v.pontos | pct }}</strong><span>{{ dif() }}</span><small>{{ varias() ? 'pelo objetivo ' + objetivo().toLowerCase() : 'contra ' + loja.cenario() }}@if (m.id !== 'ehp' && ehp(); as e) {, <span [class]="tom(v.vida_pct)">EHP {{ e }}</span> }</small></div>
    @for (q of quebra(); track q) { <p class="aviso forte perda">{{ q }}</p> }
    <f-impacto [antes]="comp().antes" [depois]="o.novo" />
    @for (q of alertas(); track q) { <p class="aviso alerta">{{ q }}</p> }<ng-content select="[aviso]" />
    @if (preco(); as x) { <hr><div class="preco"><f-moeda [n]="x.n" [v]="x.v | num: x.v < 10 ? 1 : 0" [t]="28" /></div> }
    <ng-content />`,
  styles: `:host { display: grid; gap: 9px; min-width: 0; grid-template-columns: minmax(0, 1fr); } hr { margin: 3px 0; background: var(--linha-2); width: 100%; }
    .alto { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 19px; } .it { display: flex; align-items: center; gap: 14px; min-width: 0; > div { display: grid; min-width: 0; gap: 1px; } b { font-size: 16px; line-height: 1.3; } span { color: var(--texto-2); font-size: 14.5px; } }
    .saldo { display: grid; justify-items: center; text-align: center; padding: 5px 0 1px; strong { font-size: 36px; font-weight: 700; line-height: 1.12; letter-spacing: -.01em; color: var(--texto-2); &.ganho { color: var(--ganho-vivo); } &.perda { color: var(--perda); } } > span { font-size: 15px; color: var(--texto); } small { color: var(--fraco); font-size: 12px; } }
    .preco { display: flex; justify-content: center; font-size: 16px; padding: 1px 0; } .aviso { font-size: 13px; padding-left: 10px; border-left: 2px solid currentColor; } .forte { font-size: 14px; font-weight: 600; padding: 7px 10px; border: 1px solid var(--perda-l); border-radius: var(--raio); background: var(--perda-f); }`,
})
export class Troca {
  protected readonly loja = inject(Loja);
  readonly comp = input.required<Comparacao>(); readonly op = input.required<Comparacao['op'][number]>();
  readonly preco = input<{ n: string; v: number } | null>(null);
  protected readonly nomeLugar = nomeLugar; protected readonly tom = tom;
  protected readonly medida = computed(() => principalDe(this.loja.objetivo(), this.comp().antes, this.loja.naLuta() == null ? 'DPS' : 'DPS na luta'));
  protected readonly objetivo = computed(() => nomeObjetivo(this.loja.objetivo()));
  protected readonly varias = computed(() => Object.values(this.loja.objetivo().pesos).filter(Boolean).length > 1);
  protected readonly quebra = computed(() => this.op().veredito.quebra.filter((q) => !jaDitoNoImpacto(q)));
  protected readonly alertas = computed(() => this.op().veredito.alertas.filter((q) => !jaDitoNoImpacto(q)));
  protected readonly dif = computed(() => this.medida().dif(this.comp().antes, this.op().novo));
  protected readonly ehp = computed(() => { const v = this.op().veredito.vida_pct; return Math.abs(v) >= 0.05 ? pct(v) : num(this.op().novo.ficha['TotalEHP'] ?? 0) + ' igual'; });
}
