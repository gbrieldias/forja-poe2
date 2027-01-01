import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { CORTES, type AvisoMapa } from '../../../../shared/waystone';
import { waystoneParaFarm } from '../../../../shared/conselho-farm';
import { Loja } from '../core/loja';
import { LojaMapas } from '../core/mapas';

const TOM = { pode: 'ganho', confira: 'alerta', cuidado: 'alerta', perigo: 'perda' } as const;
/** Vale a pena entrar neste mapa com esta build? A resposta primeiro, o motivo de cada modificador embaixo. */
@Component({
  selector: 'f-waystone', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let a = aviso();
    <header><h2 [class]="tom()">{{ a.titulo }}</h2><p class="fraco num">{{ a.nome }}{{ a.tier ? ', tier ' + a.tier : '' }}{{ a.corrompida ? ', corrompida' : '' }}</p></header>
    @if (soma(); as s) { <p>{{ s }}</p> }
    @if (farm(); as f) { <div class="farm"><p><b [class]="tom()">{{ f.t }}</b> para {{ f.nome }}</p>@for (l of f.linhas; track l) { <p class="fraco">{{ l }}</p> }</div> }
    @if (a.semBuild) { <p class="fraco">Sem uma build aberta, aparece só o que cada modificador faz. Carregue a sua em Builds salvas para ver o efeito nela.</p> }
    @if (a.desconhecidas.length) { <div class="alerta"><p>A Forja não conhece {{ a.desconhecidas.length === 1 ? 'este modificador. Leia antes de abrir:' : 'estes modificadores. Leia antes de abrir:' }}</p>@for (d of a.desconhecidas; track $index) { <p>{{ d }}</p> }</div> }
    <ul>@for (l of a.linhas; track l.id) { <li [class]="l.nivel"><div><strong>{{ l.pt }}</strong>@for (m of l.motivos; track $index) { <span>{{ m }}</span> }</div>
      @let n = jaNunca().includes(l.id);
      <button class="leve" [attr.aria-pressed]="n" [attr.aria-label]="(n ? 'Voltar a aceitar: ' : 'Nunca faço: ') + l.pt" (click)="nunca(l.id)">{{ n ? 'Voltar a aceitar' : 'Nunca faço' }}</button></li> } @empty { @if (!a.desconhecidas.length) { <li class="nada"><span>Esta Waystone não tem modificador que atrapalhe.</span></li> } }</ul>
    @if (a.premios.length) { <details><summary>O que ela dá a mais ({{ a.premios.length }})</summary>@for (p of a.premios; track $index) { <p>{{ p }}</p> }</details> }
    @if (a.golpes != null) { <p class="aux">Conta feita contra o inimigo do cenário da sua build. O aviso é uma sugestão da Forja: cuidado a partir de {{ cortes.cuidado }}% menos golpes, perigoso a partir de {{ cortes.perigo }}%.</p> }`,
  styles: `:host { display: grid; gap: 10px; width: 100%; } h2 { font-size: 20px; line-height: 1.25; } ul { display: grid; } li { display: flex; gap: 12px; align-items: start; justify-content: space-between; padding: 8px 0 8px 12px; border-top: 1px solid var(--linha); position: relative;
      &::before { content: ''; position: absolute; left: 0; top: 11px; bottom: 11px; width: 3px; border-radius: 2px; background: var(--linha-2); } &.cuidado::before { background: var(--alerta); } &.perigo::before { background: var(--perda); }
      strong { color: var(--titulo); font-weight: 600; } span { display: block; color: var(--texto-2); } button { flex: none; } } details p { padding: 3px 0 0 14px; } summary { cursor: pointer; }`,
})
export class VistaWaystone {
  private readonly loja = inject(Loja);
  /** o aviso como veio da leitura */
  readonly aviso = input.required<AvisoMapa>();
  protected readonly cortes = CORTES;
  private readonly m = inject(LojaMapas);
  /** para a estratégia que a pessoa segue; sem uma escolhida, a linha não aparece */
  protected readonly farm = computed(() => { const g = this.m.e()?.escolha?.guia, a = this.aviso(); return g ? { nome: g.nome, ...waystoneParaFarm(a.selo, a.premios, a.linhas.length + a.premios.length + a.desconhecidas.length, g) } : null; });
  protected readonly jaNunca = computed(() => this.loja.aj().nunca);
  protected readonly tom = computed(() => TOM[this.aviso().selo]);
  protected readonly soma = computed(() => {
    const a = this.aviso(), n = (v: number) => String(Math.round(Math.abs(v))), l: string[] = [];
    if (a.golpes != null) l.push(a.golpes <= -0.5 ? `Com tudo junto, você aguenta ${n(a.golpes)}% menos golpes.` : 'Com tudo junto, você aguenta os mesmos golpes de sempre.');
    if (a.dps != null && a.dps <= -0.5) l.push(`Seu dano cai ${n(a.dps)}%.`);
    if (a.tempo != null && a.tempo >= 0.5) l.push(`Os monstros levam ${n(a.tempo)}% mais tempo para morrer.`);
    return l.join(' ');
  });
  protected nunca(id: string): void {
    const l = this.loja.aj().nunca, sai = l.includes(id);
    void this.loja.tenta('ajustes.muda', { nunca: sai ? l.filter((x) => x !== id) : [...l, id] }, '', () => (sai ? 'Este modificador voltou a ser aceito. Vale na próxima leitura.' : 'Guardado. Toda Waystone com ele vai aparecer como perigosa.'));
  }
}
