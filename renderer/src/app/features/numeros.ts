import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { num, sinal, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { Incompleta, Falta } from '../shared/pecas';

type L = [string, string, 'ficha' | 'of', '' | '%' | '2'];
const G: { nome: string; l: L[] }[] = [
  { nome: 'Ataque', l: [['Dano por golpe', 'AverageDamage', 'of', ''], ['Usos por segundo', 'Speed', 'of', '2'], ['Chance de crítico', 'CritChance', 'of', '%'], ['Multiplicador de crítico', 'CritMultiplier', 'of', '2'], ['Chance de acertar', 'HitChance', 'of', '%']] },
  { nome: 'Defesa', l: [['Vida', 'Life', 'ficha', ''], ['Escudo de energia', 'EnergyShield', 'ficha', ''], ['Armadura', 'Armour', 'ficha', ''], ['Evasão', 'Evasion', 'ficha', ''], ['Vida efetiva (EHP)', 'TotalEHP', 'ficha', ''], ['Resistência a fogo', 'FireResist', 'ficha', '%'], ['Resistência a frio', 'ColdResist', 'ficha', '%'], ['Resistência a raio', 'LightningResist', 'ficha', '%'], ['Resistência a caos', 'ChaosResist', 'ficha', '%']] },
  { nome: 'Recursos e atributos', l: [['Mana', 'Mana', 'ficha', ''], ['Espírito', 'Spirit', 'ficha', ''], ['Espírito livre', 'SpiritUnreserved', 'ficha', ''], ['Força', 'Str', 'ficha', ''], ['Destreza', 'Dex', 'ficha', ''], ['Inteligência', 'Int', 'ficha', '']] },
];
const TIPOS: Record<string, [string, string]> = { Physical: ['Físico', '#c9b48e'], Fire: ['Fogo', '#e2744f'], Cold: ['Frio', '#79b2e8'], Lightning: ['Raio', '#e6cf58'], Chaos: ['Caos', '#b583dc'] };
@Component({
  selector: 'f-vista-numeros', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (g of grupos(); track g.nome) { <div class="pilha">
      <section class="quadro"><header><h2>{{ g.nome }}</h2></header>
        <table class="num zebra">@if (loja.e().resumoFase) { <thead><tr><th></th><th class="n">Sua</th><th class="n">Referência</th><th class="n">Diferença</th></tr></thead> }
          <tbody>@for (l of g.l; track l[0]) { <tr><td class="fraco">{{ l[0] }}</td><td class="n">{{ l[1] }}</td>@if (loja.e().resumoFase) { <td class="n">{{ l[2] }}</td><td class="n" [class]="l[4]">{{ l[3] }}</td> }</tr> }</tbody></table></section>
      @if ($first && tipos().length) { <section class="quadro"><header><h2>De que é feito o dano</h2></header>
      <ul>@for (t of tipos(); track t.nome) { <li><span>{{ t.nome }}</span><i><b [style.width.%]="t.pct" [style.background]="t.cor"></b></i><span class="num">{{ t.texto }}</span></li> }</ul></section> }</div>
    }
    <p class="aux prosa">Números do Path of Building {{ loja.e().motorVersao?.pob }}, com a árvore {{ loja.e().motorVersao?.arvore?.replace('_', '.') }}. {{ loja.e().resumoFase ? '' : 'Para ver os da referência ao lado, use "Calcular o dano desta fase" em Build de referência.' }}</p>`,
  styles: `:host { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); align-items: start; } li { display: grid; grid-template-columns: 54px 1fr 84px; gap: 10px; align-items: center; min-height: 28px; i { height: 6px; border-radius: 3px; background: var(--campo); overflow: hidden; } b { display: block; height: 100%; min-width: 2px; } .num { text-align: right; } } p { grid-column: 1 / -1; }`,
})
export class VistaNumeros {
  protected readonly loja = inject(Loja);
  protected readonly grupos = computed(() => {
    const m = this.loja.conta(), r = this.loja.e().resumoFase?.conta;
    const f = (v: number | undefined, u: string) => (v == null ? 'sem dado' : num(v, u === '2' ? 2 : u === '%' ? 1 : 0) + (u === '%' ? '%' : ''));
    return G.map((g) => ({ nome: g.nome, l: g.l.filter((l) => m?.[l[2]]?.[l[1]] != null || r?.[l[2]]?.[l[1]] != null).map(([n, k, onde, u]) => {
      const a = m?.[onde]?.[k], b = r?.[onde]?.[k], d = a != null && b != null ? a - b : 0;
      return [n, f(a, u), f(b, u), a != null && b != null ? sinal(d, u === '2' ? 2 : u === '%' ? 1 : 0) + (u === '%' ? '%' : '') : '', tom(d)];
    }) }));
  });
  protected readonly tipos = computed(() => {
    const t = Object.entries(this.loja.conta()?.tipos ?? {}).filter(([k, v]) => k in TIPOS && v > 0), s = t.reduce((a, [, v]) => a + v, 0);
    return t.sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ nome: TIPOS[k][0], cor: TIPOS[k][1], pct: (v / s) * 100, texto: v / s < 0.005 ? 'menos de 1%' : num((v / s) * 100) + '%' }));
  });
}
@Component({ selector: 'f-numeros', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Incompleta, VistaNumeros, Falta], template: `<div class="pag"><div class="topo"><div><h1>Números</h1><p>{{ skill() }}</p></div></div><f-incompleta />@if (loja.resumo()) { <f-vista-numeros /> } @else { <f-falta /> }</div>` })
export class Numeros { protected readonly loja = inject(Loja); protected readonly skill = computed(() => { const r = this.loja.resumo(), s = r?.skills.find((x) => x.id === r.usar); return s ? `Calculado com ${s.pt}.` : 'Calculado pelo Path of Building.'; }); }
