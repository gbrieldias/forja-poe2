import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rotulo } from '../../../../shared/constantes';
import type { Comparacao } from '../../../../shared/tipos';
import { entre, num, NumPipe, pct, PctPipe, SinalPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { type Cand, dpsDe, Melhoria, ORDENS, type OrdemCand, soReserva } from '../core/melhoria';
import { Arte, Moeda } from '../shared/arte';
import { Icone } from '../shared/icone';
import { Item, Mudancas, SeloTela } from '../shared/pecas';

/** As peças à venda já calculadas na build: a lista, a peça escolhida e o que ela muda. Ordenar e filtrar não calcula nada de novo. */
@Component({
  selector: 'f-resultados', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Icone, Item, Moeda, Mudancas, NumPipe, PctPipe, SeloTela, SinalPipe],
  template: `
    @if (todas().length) {
      <div class="barra2"><h3>Resultados <span class="aux num">{{ vis().length === todas().length ? '' : (vis().length | num) + ' de ' }}{{ todas().length | num }}</span></h3>
        <label class="lin aux"><input type="checkbox" [checked]="so()" (change)="so.set(!so())">Só as que melhoram</label>
        @if (!loja.simples()) { <label class="lin aux">Ganho mínimo<input type="number" class="min" step="0.5" [value]="minimo() ?? ''" (input)="minimo.set($any($event.target).value.trim() === '' ? null : entre($any($event.target).value, -1000, 100000, 0))">%</label>
          <select aria-label="De onde" (change)="fonte.set($any($event.target).value)"><option value="">Únicos e anúncios</option><option value="unicos">Só únicos</option><option value="anuncios">Só anúncios</option></select> }
        <select class="ord" aria-label="Ordenar por" (change)="m.ordem.set($any($event.target).value)">@for (o of ordens; track o[0]) { <option [value]="o[0]" [selected]="o[0] === m.ordem()">{{ o[1] }}</option> }</select>
        @if (m.busca().itens.length) { <button class="leve" (click)="limpa()">Limpar anúncios</button> }</div>
      <div class="tres">
        <div class="lista" role="listbox" aria-label="Peças à venda" tabindex="0" (keydown)="tecla($event)">
          @for (k of vis().slice(0, quantos()); track k.id; let i = $index) {
            @let v = k.c.op[0].veredito;
            <div role="option" class="linha" [attr.aria-selected]="k.id === atual()?.id" [class.velho]="k.velho" (click)="visto.set(k.id)"><span class="pos num">{{ i + 1 }}</span><f-arte class="caixinha" [peca]="k.c.item" [t]="40" />
              <span class="nome"><b class="corta" [class]="k.c.item.rar">{{ k.c.item.nomePt }}</b><small class="corta">@if (varios()) { {{ rotulo(k.slot) }}, }{{ k.c.item.basePt }}</small>
                <span class="chips">@if (selos()[k.id]; as s) { <span class="marca cobre">{{ s }}</span> } @else if (v.quebra.length) { <f-selo [selo]="v.selo" [nome]="v.nome" /> } @else if (k.troca) { <span class="marca alerta" [title]="'Piora ' + k.troca">Troca</span> }<span class="marca num" [class]="tom(k.dano)">Dano {{ k.dano | pct }}</span><span class="marca num" [class]="tom(k.vida)">EHP {{ k.vida | pct }}</span></span></span>
              <span class="lado num"><b [class]="tom(k.ganho)">{{ k.ganho | pct }}</b>@if (preco(k.c); as x) { <f-moeda [n]="x.n" [v]="x.v | num: x.v < 10 ? 1 : 0" [so]="true" [t]="20" /> } @else { <small>sem preço</small> }</span></div>
          } @empty { <p class="fraco nada">Nenhuma peça passa nestes filtros. {{ so() ? 'Desmarque "Só as que melhoram" para ver as outras.' : '' }}</p> }
          @if (vis().length > quantos()) { <button class="leve mais" (click)="quantos.set(quantos() + 60)">Mostrar mais {{ min(60, vis().length - quantos()) }}</button> }
        </div>
        @if (atual(); as k) {
          @let o = k.c.op[0]; @let v = o.veredito;
          <section class="peca" aria-label="Peça escolhida"><f-item [peca]="k.c.item" [contra]="{ outra: o.atual, lado: 'nova' }" [arte]="80" />
            @if (fora(k.c).length) { <p class="alerta aux">Fora da conta: {{ fora(k.c).join('; ') }}</p> }
            <div class="fila acoes">
              @if (k.media) { <button class="bt brasa" [disabled]="!!loja.ocupado()" (click)="noSite(k)"><f-icone n="lupa" [t]="14" /><span class="num">Ver à venda@if (preco(k.c); as x) {, média {{ x.v | num: x.v < 10 ? 1 : 0 }} {{ x.n }} }</span></button> }
              @else if (m.pesquisa(); as p) { <button class="bt brasa" title="Abre de novo a pesquisa em que este anúncio apareceu" (click)="loja.tenta('mercado.abre', { url: p.link, para: 'melhorar', slot: p.slot })"><f-icone n="lupa" [t]="14" />Voltar aos anúncios</button> }
              <button class="bt" (click)="usa(k)">Usar na build</button><button class="bt" (click)="loja.tenta('historico.guarda', { raw: k.c.raw, slot: k.slot, preco: k.c.preco }, '', guardou)">Guardar</button><button class="leve" (click)="copia(k)">Copiar item</button>@if (!k.media) { <button class="leve" (click)="loja.tenta('melhora.tira', { id: k.id })">Tirar da lista</button> }</div>
            @if (o.atual; as a) { <details><summary>Em uso: {{ a.nomePt }}</summary><f-item [peca]="a" [contra]="{ outra: k.c.item, lado: 'atual' }" [arte]="64" /></details> }</section>
          <section class="impacto" aria-label="O que muda na build"><h3>O que muda na build</h3><p class="aux">{{ rotulo(k.slot) }}, no lugar de {{ o.atual?.nomePt ?? 'nada' }}</p>
            <div class="nota" [class]="v.quebra.length ? 'ruim' : k.troca ? 'talvez' : tom(k.ganho) === 'ganho' ? 'bom' : tom(k.ganho) === 'perda' ? 'ruim' : ''"><div><b>{{ k.troca && !v.quebra.length ? 'Melhora um lado, piora outro' : v.nome }}</b><small>pelo objetivo desta build</small></div><strong class="num">{{ k.ganho | pct }}</strong></div>
            <div class="dois"><div><small>DPS no jogo</small><b class="num">{{ dpsDe(o.novo) | num }}</b><span class="num" [class]="tom(k.dano)">{{ dpsDe(o.novo) - dpsDe(k.c.antes) | sinal: 0 }}</span></div><div><small>Vida efetiva (EHP)</small><b class="num">{{ o.novo.ficha['TotalEHP'] | num }}</b><span class="num" [class]="tom(k.vida)">{{ (o.novo.ficha['TotalEHP'] ?? 0) - (k.c.antes.ficha['TotalEHP'] ?? 0) | sinal: 0 }}</span></div></div>
            @if (k.velho) { <p class="alerta">Conta feita antes de a build mudar.</p> }
            @for (q of v.quebra; track q) { <p class="perda">{{ q }}</p> } @for (q of v.alertas; track q) { <p class="alerta">{{ q }}</p> } @if (k.troca && !v.quebra.length) { <p class="alerta">Piora {{ k.troca }}</p> }
            @if (soReserva(k) && k.ganho > 0) { <p class="alerta">{{ loja.skill() ? 'Esta habilidade' : 'O seu ataque' }} usa outro conjunto de armas. A conta supõe sempre ligado o que esta peça concede; no jogo, isso depende de você trocar de conjunto.</p> }
            @if (custo(k); as t) { <p class="aux">{{ t }}</p> }
            <f-mudancas [antes]="k.c.antes" [depois]="o.novo" /></section>
        }
      </div> }`,
  styles: `:host { display: block; container-type: inline-size; } .barra2 { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin: 12px 0 8px; padding-top: 10px; border-top: 1px solid var(--linha); h3 { margin-right: auto; font-size: 14px; color: var(--titulo); } } .min { width: 64px; min-height: 26px; }
    .tres { display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr); align-items: start; } .lista { max-height: 336px; overflow: auto; border: 1px solid var(--linha); border-radius: var(--raio); background: var(--fundo-2); }
    .linha { display: flex; align-items: center; gap: 9px; padding: 6px 10px 6px 6px; border-top: 1px solid var(--linha); cursor: pointer; &:first-child { border-top: 0; } &:hover { background: var(--passa); } &[aria-selected='true'] { background: var(--marcado); box-shadow: inset 3px 0 var(--cobre); } &.velho { opacity: .6; } }
    .pos { width: 22px; text-align: right; color: var(--apagado); font-size: 12px; flex: none; } .nome { display: grid; flex: 1; min-width: 0; line-height: 1.3; b { font-weight: 500; } small { color: var(--fraco); font-size: 12px; } } .chips { display: flex; flex-wrap: wrap; gap: 3px 4px; margin-top: 3px; .marca { font-size: 11px; line-height: 16px; padding: 0 5px; } }
    .lado { display: grid; justify-items: end; gap: 3px; flex: none; b { font-size: 14.5px; } small { color: var(--apagado); font-size: 11.5px; } } .nada { padding: 14px; } .mais { width: 100%; justify-content: center; padding: 8px; }
    .peca, .impacto { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; align-content: start; } .peca { padding: 12px 14px; border: 1px solid var(--linha); border-radius: var(--raio); background: var(--fundo-2); } .acoes { margin-top: 4px; } details { border-top: 1px solid var(--linha); padding-top: 6px; } summary { cursor: pointer; color: var(--fraco); padding: 3px 0; }
    .nota { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 9px 12px; border: 1px solid var(--linha-2); border-radius: var(--raio); background: var(--elevado); > div { display: grid; line-height: 1.3; } small { color: var(--fraco); font-size: 12px; } strong { font-size: 22px; white-space: nowrap; } &.bom { background: #1c2a1e; border-color: #3f6b47; b, strong { color: var(--ganho); } } &.ruim { background: #331b17; border-color: #7a352c; b, strong { color: #f58b7d; } } &.talvez { background: #2e2715; border-color: #6b5722; b, strong { color: var(--alerta); } } }
    .dois { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; > div { display: grid; justify-items: center; padding: 7px 6px; border: 1px solid var(--linha); border-radius: var(--raio); background: var(--fundo-2); line-height: 1.35; } small { color: var(--fraco); font-size: 12px; } b { font-size: 17px; color: var(--titulo); } }
    @container (min-width: 640px) { .tres { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } .lista { grid-column: 1 / -1; } } @container (min-width: 1000px) { .tres { grid-template-columns: minmax(300px, 1fr) minmax(0, 1.05fr) minmax(0, 1fr); } .lista { grid-column: auto; max-height: 640px; } }`,
})
export class Resultados {
  protected readonly loja = inject(Loja);
  protected readonly m = inject(Melhoria);
  /** os espaços mostrados; mais de um quando a tela é a de todas as peças */
  readonly lugares = input.required<string[]>();
  protected readonly rotulo = rotulo; protected readonly tom = tom; protected readonly entre = entre; protected readonly dpsDe = dpsDe; protected readonly soReserva = soReserva; protected readonly min = Math.min;
  protected readonly ordens: [OrdemCand, string][] = ORDENS;
  protected readonly so = signal(false); protected readonly minimo = signal<number | null>(null); protected readonly fonte = signal<'' | 'unicos' | 'anuncios'>('');
  protected readonly varios = computed(() => this.lugares().length > 1);
  protected readonly todas = computed(() => { const l = this.lugares(); return this.m.todos().filter((k) => l.includes(k.slot)); });
  protected readonly vis = computed(() => {
    const q = this.minimo(), f = this.fonte(), teto = this.m.filtros().teto, max = teto > 0 ? this.m.emDivine([teto, this.m.filtros().moeda, '']) : null;
    return this.m.ordena(this.todas().filter((k) => (!this.so() || (k.ganho > 0.05 && !k.c.op[0].veredito.quebra.length)) && (q == null || k.ganho >= q) && (!f || (f === 'unicos') === !!k.media) && (max == null || k.divine == null || k.divine <= max * 1.0001)));
  });
  protected readonly selos = computed(() => this.m.destaques(this.vis()));
  protected readonly quantos = linkedSignal({ source: this.lugares, computation: () => 60 });
  protected readonly visto = signal('');
  protected readonly atual = computed((): Cand | null => this.vis().find((k) => k.id === this.visto()) ?? this.vis()[0] ?? null);
  protected readonly guardou = (): string => 'Guardada no histórico.';

  protected fora(c: Comparacao): string[] { return c.naoCalculado.filter((x) => !c.item.naoLidas.includes(x)); }
  /** Preço pequeno em divine fica ilegível: aí vale em Exalted Orb, pela cotação do dia. */
  protected preco(c: Comparacao): { n: string; v: number } | null { const p = c.preco, e = this.loja.e().mercado?.porDivine['exalted']; return !p ? null : p[1] === 'divine' && p[0] < 1 && e ? { n: 'Exalted Orb', v: p[0] * e } : { n: p[2], v: p[0] }; }
  /** Abaixo de 1 divine a divisão daria milhares por cento, que não ajudam a escolher. */
  protected custo(k: Cand): string { return k.divine && k.divine >= 1 && k.ganho > 0.05 && !k.troca ? `Cada Divine Orb gasto rende ${pct(k.ganho / k.divine, 2)}. O preço dela é de ${num(k.divine, 1)} divine.` : ''; }
  protected tecla(e: KeyboardEvent): void {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], l = this.vis().slice(0, this.quantos());
    if (!d || !l.length) return;
    e.preventDefault();
    const i = Math.min(l.length - 1, Math.max(0, l.findIndex((k) => k.id === this.atual()?.id) + d));
    this.visto.set(l[i].id);
    (e.currentTarget as HTMLElement).querySelectorAll('.linha')[i]?.scrollIntoView({ block: 'nearest' });
  }
  protected limpa(): void { void this.loja.tenta('melhora.tira', { id: null }); }
  protected usa(k: Cand): void { void this.loja.tenta('build.veste', { slot: k.slot, raw: k.c.raw }, '', () => `${k.c.item.nomePt} entrou na build. Dá para desfazer em Builds salvas.`); }
  protected copia(k: Cand): void { void this.loja.copia(k.c.raw, 'Copiada. Dá para colar no Path of Building.'); }
  protected async noSite(k: Cand): Promise<void> {
    const r = await this.loja.tenta('preco.link', { filtro: { props: [], linhas: [], categoria: null, base: k.c.item.base, raridade: 'unique', nome: k.c.item.nome, numeros: [], identificado: '', corrupted: 'nao', mirrored: '', sanctified: '', venda: 'securable', moeda: '', desde: '' } });
    if (r) { this.m.pesquisa.set({ slot: k.slot, link: r.link }); await this.loja.tenta('mercado.abre', { url: r.link, para: 'melhorar', slot: k.slot }); }
  }
}
