import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { rotulo } from '../../../../shared/constantes';
import { doPainel } from '../../../../shared/tela';
import type { Gema, Grupo } from '../../../../shared/tipos';
import { NumPipe, num } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte } from '../shared/arte';
import { Icone } from '../shared/icone';
import { MontarSkills } from './montar-skills';
import { TestaSuportes } from './suportes';
import { ComDica } from '../shared/dica';
import { Falta, Lado, SeletorFase } from '../shared/pecas';

interface Vista { g: Grupo; skill: Gema; sup: { gema: Gema; nota: string; cor: string }[]; nota: string; cor: string; dps: number; efetivo: number; principal: boolean; conjunto: string; id: string }
@Component({
  selector: 'f-vista-gemas', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, ComDica, NumPipe],
  template: `
    @if (grupos().length) { <section class="quadro"><div class="rolagem"><table><thead><tr><th>Habilidade</th><th class="n">Nível</th><th class="n larg">Qualidade</th><th class="n">DPS</th><th>Suportes</th><th class="larg">Onde</th></tr></thead><tbody>
      @for (v of grupos(); track $index) {
        <tr [class.off]="!v.g.ligado" [class.usa]="v.principal"><td><div class="hab"><f-arte [gema]="v.skill" [t]="44" [fDica]="{ gema: v.skill, efetivo: v.efetivo, nota: v.nota, conjunto: v.conjunto }" /><div><div class="tit"><b [class]="'gem c-' + v.skill.cor">{{ v.skill.pt }}</b>@if (v.principal) { <span class="marca ouro">principal</span> }</div>@if (v.principal && custo(); as c) { <div class="aux num">{{ c }}</div> }@if (v.nota) { <div class="aux" [class]="v.cor">{{ v.nota }}</div> }<div class="aux estr">{{ onde(v.g, v.skill) }}</div></div></div></td>
          <td class="n">{{ v.skill.nivel ?? '' }}@if (v.efetivo && v.efetivo !== v.skill.nivel) { <div class="aux" title="Nível com os bônus da build">{{ v.efetivo }} com bônus</div> }</td><td class="n larg">{{ v.skill.qualidade ? v.skill.qualidade + '%' : '' }}</td><td class="n"><b>{{ v.dps > 0 ? (v.dps | num) : '' }}</b></td>
          <td><div class="sup">@for (s of v.sup; track $index) { <span class="chip" [class.vago]="s.nota === 'falta'" [fDica]="{ gema: s.gema, nota: s.nota === 'falta' ? 'A referência usa este suporte aqui e você não.' : s.nota === 'só na sua' ? 'A referência não usa este suporte aqui.' : s.nota }"><f-arte [gema]="s.gema" [t]="26" />{{ s.gema.pt }}@if (s.nota) { <small [class]="s.cor">{{ s.nota }}</small> }</span> } @empty { <span class="aux">Sem suportes</span> }@if (podeTestar() && v.id) { <button class="leve" [attr.aria-label]="'Testar suportes em ' + v.skill.pt" (click)="testar.emit(v.id)">Testar suportes</button> }</div></td>
          <td class="aux larg">{{ onde(v.g, v.skill) }}</td></tr>
      }</tbody></table></div></section> } @else { <p class="fraco">Esta fase não traz gemas.</p> }`,
  styles: `:host { display: block; container-type: inline-size; } .estr { display: none; } td.n { white-space: nowrap; } @container (max-width: 820px) { .larg { display: none; } .estr { display: block; } } .off { opacity: .55; } .sup { display: flex; flex-wrap: wrap; gap: 5px; min-width: 240px; } .chip { padding: 2px 8px 2px 3px; } .vago { border-style: dashed; background: none; } .usa .vago { border-color: var(--fraco); } .hab { display: flex; gap: 11px; align-items: center; .tit { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; } } tr.usa { background: var(--marcado); > td { background: none; } } small { font-size: 12px; } td { padding-block: 6px; }`,
})
export class VistaGemas {
  private readonly loja = inject(Loja);
  readonly ref = input(false);
  /** a pessoa quer trocar os suportes desta habilidade só para ver a conta */
  readonly testar = output<string>();
  readonly podeTestar = input(false);
  protected readonly grupos = computed((): Vista[] => {
    const f = this.ref() ? this.loja.fase() : this.loja.e().minha, d = this.loja.dif(), r = this.ref() ? this.loja.e().resumoFase : this.loja.resumo();
    if (!f) return [];
    // a mesma habilidade pode estar duas vezes na build: cada linha acha a sua, na ordem
    const vistas = new Map<string, number>(), idDe = (g: Grupo, nome: string): string => { if (this.ref() || !g.ligado) return ''; const dada = !!(g.fonte || g.concedida), k = nome + dada, n = vistas.get(k) ?? 0; vistas.set(k, n + 1); return (r?.skills ?? []).filter((s) => s.gema === nome && !!s.fonte === dada)[n]?.id ?? ''; };
    return f.grupos.filter((g) => g.gemas.some((x) => !x.suporte)).map((g): Vista => {
      const skill = g.gemas.find((x) => !x.suporte)!, x = d?.grupos.find((y) => y.skill.nome === skill.nome);
      const calc = (r?.skills ?? []).filter((s) => s.gema === skill.nome || s.nome === skill.nome), dps = Math.max(0, ...calc.map((s) => (s.jogo ? doPainel(s) : s.dps))), principal = !!r?.usar && calc.some((s) => s.id === r.usar);
      const sup = g.gemas.filter((y) => y !== skill).map((gema) => {
        if (!x) return { gema, nota: '', cor: '' };
        if (!this.ref()) return x.extras.some((e) => e.nome === gema.nome) ? { gema, nota: 'só na sua', cor: 'fraco' } : { gema, nota: '', cor: '' };
        const l = x.linhas.find((y) => y.gema.nome === gema.nome);
        if (l?.estado === 'falta') return { gema, nota: 'você não tem', cor: 'ganho' };
        if (l?.estado === 'menor') return { gema, nota: `a sua é ${l.tenho!.nome !== gema.nome ? 'a versão menor' : 'nível ' + l.tenho!.nivel}`, cor: 'alerta' };
        return { gema, nota: '', cor: '' };
      });
      let nota = '', cor = '';
      if (d && this.ref() && x && !x.tem) { nota = 'Você não tem esta habilidade'; cor = 'ganho'; }
      else if (d && !this.ref() && !x && !g.fonte && !skill.dada) { nota = 'A referência não usa'; cor = 'fraco'; }
      else if (!this.ref() && x) { const falta = x.linhas.filter((l) => l.estado === 'falta').map((l) => l.gema); if (falta.length) { sup.push(...falta.map((gema) => ({ gema, nota: 'falta', cor: 'alerta' }))); } }
      return { g, skill, sup, nota, cor, dps, principal, efetivo: calc.length ? Math.max(...calc.map((s) => s.nivel)) : 0, conjunto: g.conjuntos.length === 1 ? `Conjunto de armas ${g.conjuntos[0]}` : '', id: idDe(g, skill.nome) };
    }).sort((a, b) => Number(b.principal) - Number(a.principal) || Number(!!(a.g.fonte || a.skill.dada)) - Number(!!(b.g.fonte || b.skill.dada)) || b.dps - a.dps);
  });
  /** Só a habilidade calculada tem custo na conta. */
  protected readonly custo = computed(() => {
    const o = (this.ref() ? this.loja.e().resumoFase : this.loja.resumo())?.conta?.of ?? {};
    return ([['ManaCost', 'de mana por uso'], ['LifeCost', 'de vida por uso'], ['ManaPerSecondCost', 'de mana por segundo'], ['LifePerSecondCost', 'de vida por segundo'], ['Cooldown', 's de recarga']] as const).filter(([k]) => o[k] > 0).map(([k, n]) => `${num(o[k], k === 'Cooldown' ? 2 : 0)} ${n}`).join(', ');
  });
  protected onde(g: Grupo, s: Gema): string { return [g.fonte || g.concedida || s.dada ? 'Vem de peça ou passiva' : '', g.conjuntos.length === 1 ? `Conjunto de armas ${g.conjuntos[0]}` : g.espaco ? rotulo(g.espaco) : '', g.ligado ? '' : 'Desligada'].filter(Boolean).join(', '); }
}
@Component({
  selector: 'f-gemas', changeDetection: ChangeDetectionStrategy.OnPush, imports: [VistaGemas, Falta, Lado, SeletorFase, MontarSkills, TestaSuportes, Icone],
  template: `<div class="pag"><div class="topo"><div><h1>{{ testa() ? 'Testar suportes' : 'Habilidades' }}</h1>@if (testa()) { <p>Troque os suportes de uma habilidade e veja o que você ganha e perde.</p> }</div>
    @if (testa()) { <button class="bt" (click)="testa.set('')"><f-icone n="esquerda" [t]="14" />Voltar para Habilidades</button> } @else {
      @if (ref()) { <f-fase /> } @else { @if (!edita() && loja.resumo()?.skills?.length) { <button class="bt" (click)="testa.set(loja.resumo()?.usar || 'principal')">Testar suportes</button> }@if (loja.e().perfil?.jogo) { <button class="bt" [class.prim]="edita()" [attr.aria-pressed]="edita()" (click)="edita.set(!edita())"><f-icone [n]="edita() ? 'certo' : 'lapis'" [t]="14" />{{ edita() ? 'Pronto' : 'Editar habilidades e suportes' }}</button> } }<f-lado [ref]="ref()" (muda)="ref.set($event)" /> }</div>
    @if (!ref() && !loja.e().minha) { <f-falta /> } @else if (testa()) { <f-testa-suportes [skill]="testa()" /> } @else if (edita() && !ref()) { <f-montar-skills /> } @else if (ref() ? loja.fase() : loja.e().minha) { <f-vista-gemas [ref]="ref()" [podeTestar]="true" (testar)="testa.set($event)" /> } @else { <f-falta /> }</div>`,
})
export class Gemas {
  protected readonly loja = inject(Loja); protected readonly ref = signal(false); protected readonly edita = signal(false);
  /** pelo endereço: a habilidade que abre em teste */
  readonly testar = input('', { transform: (s: string | undefined) => s ?? '' });
  protected readonly testa = linkedSignal(() => this.testar());
}
