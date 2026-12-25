import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rotulo } from '../../../../shared/constantes';
import type { DifGrupo } from '../../../../shared/diferencas';
import type { Gema, PecaRef } from '../../../../shared/tipos';
import { Loja } from '../core/loja';
import { noConjunto } from './equipamento';
import { Arte } from '../shared/arte';
import { ComDica } from '../shared/dica';
import { Icone } from '../shared/icone';
import { Falta, NomePeca, nomePeca, SeletorFase } from '../shared/pecas';

const IC = { gema: 'gemas', peca: 'equipamento', passiva: 'arvore', nivel: 'melhorar', atributo: 'aviso' };
@Component({
  selector: 'f-prioridades', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, ComDica, Icone],
  template: `<ol>@for (p of lista(); track $index) { <li [title]="p.gema || p.peca ? '' : nome(p.porque)" [fDica]="p.gema ? { gema: p.gema, nota: nome(p.porque) } : p.peca ? { peca: p.peca } : null"><span class="fig">@if (p.gema || p.peca) { <f-arte [gema]="p.gema ?? null" [peca]="p.peca ?? null" [t]="26" /> } @else { <f-icone [n]="ic[p.tipo]" [class]="p.peso >= 80 ? 'alerta' : 'fraco'" [t]="16" /> }</span><span class="cresce">{{ p.texto }}</span><span class="aux corta">{{ nome(p.porque) }}</span></li> } @empty { <li class="ganho">Nada pendente: a sua build já tem o que esta fase pede.</li> }</ol>`,
  styles: `:host { display: block; container-type: inline-size; } @container (max-width: 430px) { .aux { display: none; } } li { display: flex; gap: 10px; align-items: center; min-height: 34px; padding: 3px 0; border-top: 1px solid var(--linha); &:first-child { border: 0; } } .aux { max-width: 48%; } .fig { width: 26px; display: grid; place-items: center; flex: none; }`,
})
export class Prioridades {
  protected readonly loja = inject(Loja);
  readonly max = input(100);
  protected readonly ic = IC;
  protected readonly lista = computed(() => this.loja.dif()?.prioridades.slice(0, this.max()) ?? []);
  protected nome(t: string): string { return t.replace(/ em (Weapon \d(?: Swap)?|Helmet|Body Armour|Gloves|Boots|Belt|Amulet|Ring \d)$/, (_, s: string) => ' em ' + rotulo(s)); }
}

@Component({
  selector: 'f-vista-dif', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, ComDica, NomePeca, Prioridades],
  template: `
    @if (loja.dif(); as d) {
      <section class="quadro"><header><h2>Por ordem de importância</h2></header><f-prioridades /></section>
      <section class="quadro"><header><h2>Peças</h2></header>
        <table class="zebra pcs"><thead><tr><th>Espaço</th><th>Referência</th><th>Sua</th><th></th></tr></thead><tbody>@for (p of d.pecas; track p.slot) { <tr><td class="fraco esp">{{ rotulo(p.slot) }}</td><td><f-nome-peca [p]="p.ref" [nome]="nomePeca(p.ref)" [t]="32" [fDica]="{ peca: p.ref, slot: p.slot }" /></td><td>@if (p.minha; as m) { <f-nome-peca [p]="m" [nome]="minha(m, p.onde || p.slot)" [t]="32" [fDica]="{ peca: loja.resumo()?.pecas?.[p.onde || p.slot] ?? m, slot: p.onde || p.slot }" /> } @else { <span class="fraco">vazio</span> }</td><td class="est"><span class="marca" [class.ganho]="p.igual" [class.alerta]="!p.minha">{{ p.onde ? noConjunto(p.onde) : p.igual ? 'igual' : p.minha ? 'outra' : 'falta' }}</span></td></tr> } @empty { <tr><td class="fraco" colspan="4">Esta fase não traz peças.</td></tr> }</tbody></table></section>
      <div class="pilha">
        <section class="quadro"><header><h2>Habilidades</h2></header><table><tbody>@for (g of d.grupos; track $index) { <tr><td><div class="gm"><f-arte [gema]="g.skill" [t]="32" [fDica]="{ gema: g.skill }" /><div>{{ g.skill.pt }}@if (g.tem && falta(g).length) { <div class="fs">falta @for (x of falta(g); track x.nome) { <span class="chip" [fDica]="{ gema: x }"><f-arte [gema]="x" [t]="20" />{{ x.pt }}</span> }</div> }</div></div></td><td class="fino"><span class="marca" [class.ganho]="g.tem && !falta(g).length" [class.alerta]="!g.tem">{{ !g.tem ? 'falta' : falta(g).length ? 'incompleta' : 'igual' }}</span></td></tr> }
          @for (g of d.skillsAMais; track $index) { <tr><td><div class="gm"><f-arte [gema]="g" [t]="32" [fDica]="{ gema: g }" />{{ g.pt }}</div></td><td class="fino"><span class="marca">só na sua</span></td></tr> }</tbody></table></section>
        @if (d.passivas; as p) { <section class="quadro"><header><h2>Passivas</h2></header><dl class="par"><dt>Para pegar</dt><dd class="ganho">{{ p.falta.length }}</dd><dt>Iguais</dt><dd>{{ p.igual.length }}</dd><dt>Só na sua</dt><dd class="perda">{{ p.sobra.length }}</dd></dl></section> }
      </div>
    }`,
  styles: ':host { display: grid; gap: 12px; align-items: start; grid-template-columns: minmax(0, 1fr); } @container (min-width: 860px) { :host { grid-template-columns: repeat(2, minmax(0, 1fr)); } } @container (min-width: 1400px) { :host { grid-template-columns: 1.15fr 1.15fr .8fr; } } .pcs { table-layout: fixed; .marca { white-space: normal; } td { overflow-wrap: anywhere; } th:first-child { width: 21%; } th:last-child { width: 19%; } } .gm { display: flex; gap: 10px; align-items: center; } .fs { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; color: var(--fraco); font-size: 12px; margin-top: 3px; .chip { font-size: 12px; } }',
})
export class VistaDiferencas { protected readonly loja = inject(Loja); protected readonly rotulo = rotulo; protected readonly noConjunto = noConjunto; protected readonly nomePeca = nomePeca; protected minha(p: PecaRef, slot: string): string { return (p.rar === 'UNIQUE' && this.loja.resumo()?.pecas[slot]?.nomePt) || nomePeca(p); } protected falta(g: DifGrupo): Gema[] { return g.linhas.filter((l) => l.estado === 'falta').map((l) => l.gema); } }

@Component({
  selector: 'f-diferencas', changeDetection: ChangeDetectionStrategy.OnPush, imports: [VistaDiferencas, Falta, SeletorFase],
  template: `<div class="pag"><div class="topo"><div><h1>Diferenças</h1><p>A sua build ao lado de {{ loja.e().referencia?.nome ?? 'uma referência' }}. Diferença não é erro: a sua pode ter motivo para fugir do guia.</p></div><f-fase /></div>
    @if (loja.dif()) { <f-vista-dif /> } @else if (!loja.e().minha) { <f-falta /> } @else { <f-falta titulo="Falta a referência" texto="Escolha o guia que você segue para ver o que muda entre ele e a sua build." botao="Escolher referência" rota="/referencia" /> }</div>`,
})
export class Diferencas { protected readonly loja = inject(Loja); }
