import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { cotacaoVelha } from '../../../../shared/anuncios';
import { contaRenda, DIZ_AMOSTRA, porFarm, type Sessao } from '../../../../shared/rendimento';
import type { EstadoMoedas } from '../../../../shared/tipos';
import { entre, fino, quando } from '../core/formato';
import { LojaFarming } from '../core/farming';
import { Loja } from '../core/loja';
import { LojaMapas } from '../core/mapas';
import { Arte, Moeda } from './arte';
import { CotacaoTela } from './cotacao';

/** Quanto cada farm rendeu para a própria pessoa. Só entra o que ela anota. */
@Component({
  selector: 'f-rendimento', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Moeda, CotacaoTela],
  template: `<section class="quadro"><header><h2>Meu rendimento</h2><span class="puxa"></span><f-cotacao />@if (!aberta() && farm(); as f) { <button class="bt" (click)="fa.sessao({ o: 'abre', farm: f.id })">Anotar uma sessão de {{ f.nome }}</button> }</header>
    @if (aberta(); as s) {
      <div class="sessao"><h3>Sessão de {{ nome(s.farm) }}, aberta {{ quando(s.de * 1000) }}</h3>
        <div class="fila"><label class="rot">Mapas feitos<input type="number" min="0" [value]="s.mapas" (change)="muda(s, 'mapas', $any($event.target).value)"></label><label class="rot">Minutos jogados<input type="number" min="0" [value]="s.minutos || ''" placeholder="auto" (change)="muda(s, 'minutos', $any($event.target).value)"></label>
          @if (visto(s); as v) { <button class="leve" (click)="fa.sessao({ o: 'muda', id: s.id, mapas: v.n, minutos: v.min })">Usar o registro do jogo: {{ v.n }} {{ v.n === 1 ? 'mapa' : 'mapas' }}, {{ v.min }} min</button> }</div>
        <form class="fila" (submit)="poe($event, s)"><label class="rot">O que é<select #lado (change)="lado2.set($any($event.target).value)"><option value="ganhos">Ganho</option><option value="gastos">Gasto</option></select></label>
          <label class="rot cresce">Item<input type="text" name="nome" list="f-moedas" maxlength="80" autocomplete="off" [value]="item()" (input)="escolhe($any($event.target).value)"></label><datalist id="f-moedas">@for (n of nomes(); track n) { <option [value]="n"></option> }</datalist>
          <label class="rot">Quantos<input type="number" name="qt" min="1" value="1"></label><label class="rot">Cada um, em Divine Orb<input type="number" name="cada" min="0" step="any" [value]="valor()"></label>
          <button class="bt" type="submit">Anotar</button></form>
        @if (lado2() === 'ganhos') { <label class="lin"><input type="checkbox" [checked]="raro()" (change)="raro.set($any($event.target).checked)">Prêmio raro: a conta também aparece sem ele</label> }
        @if (velha()) { <p class="aux">A cotação está antiga ou indisponível: digite o valor de cada item.</p> }
        <div class="lados">@for (l of lados; track l[0]) { <div><h3>{{ l[1] }}</h3><ul>@for (i of s[l[0]]; track $index) { <li><f-arte [peca]="{ nome: i.nome }" [t]="24" /><span>{{ i.qt }}x {{ i.nome }}@if (i.raro) { <span class="marca">Raro</span> }</span><b class="num"><f-moeda n="divine" [v]="fino(i.qt * i.cada)" [t]="16" /></b><button class="leve" aria-label="Tirar" (click)="fa.sessao({ o: 'tira', id: s.id, lado: l[0], i: $index })">Tirar</button></li> } @empty { <li class="fraco">Nada anotado.</li> }</ul></div> }</div>
        <button class="bt prim" (click)="fa.sessao({ o: 'fecha', id: s.id })">Encerrar a sessão</button></div> }
    @if (farms().length) { <div class="rolagem"><table class="num"><thead><tr><th>Farm</th><th class="n">Sessões</th><th class="n">Mapas</th><th class="n">Horas</th><th class="n">Gasto</th><th class="n">Ganho</th><th class="n">Lucro por hora</th><th class="n">Sem os raros</th><th>Amostra</th></tr></thead>
        <tbody>@for (f of farms(); track f.farm) { <tr><td>{{ nome(f.farm) }}</td><td class="n">{{ f.c.sessoes }}</td><td class="n">{{ f.c.mapas }}</td><td class="n">{{ fino(f.c.horas) }}</td><td class="n">{{ fino(f.c.gasto) }}</td><td class="n">{{ fino(f.c.ganho) }}</td><td class="n"><b>{{ f.c.porHora == null ? '-' : fino(f.c.porHora) }}</b></td><td class="n">{{ !f.c.temRaro ? '-' : f.c.semRaros.porHora == null ? '-' : fino(f.c.semRaros.porHora) }}</td><td class="fraco">{{ amostra[f.c.amostra] }}</td></tr> }</tbody></table></div>
      <p class="aux">Valores em Divine Orb, pelo preço do dia em que você anotou.</p>
      <details><summary>Sessões anotadas ({{ feitas().length }})</summary><ul>@for (s of feitas().slice(0, 40); track s.id) { @let c = conta(s); <li><span>{{ quando(s.de * 1000) }}, {{ nome(s.farm) }}, {{ s.mapas }} {{ s.mapas === 1 ? 'mapa' : 'mapas' }} em {{ s.minutos }} min</span><b class="num" [class.ganho]="c > 0" [class.perda]="c < 0">{{ fino(c) }}</b>@if (apagar() === s.id) { <button class="bt perigo" (click)="fa.sessao({ o: 'apaga', id: s.id }); apagar.set('')">Apagar de vez</button> } @else { <button class="leve" (click)="apagar.set(s.id)">Apagar</button> }</li> }</ul></details>
    } @else if (!aberta()) { <p class="fraco">Nada anotado ainda. A Forja não vê o que cai no chão: anote gastos e ganhos de uma sessão para saber quanto o farm rende para você.</p> }</section>`,
  styles: `.puxa { flex: 1; } .sessao { display: grid; gap: 10px; padding-bottom: 14px; margin-bottom: 10px; border-bottom: 1px solid var(--linha); justify-items: start; > form, > .lados { width: 100%; } } .fila { display: flex; flex-wrap: wrap; gap: 8px; align-items: end; } .cresce { flex: 1; min-width: 180px; input { width: 100%; } } .rot input[type='number'] { width: 110px; }
    .lados { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 6px 24px; } li { display: flex; align-items: center; gap: 9px; padding: 4px 0; > span { flex: 1; min-width: 0; } .marca { margin-left: 6px; } } .rolagem { overflow-x: auto; } summary { cursor: pointer; margin-top: 8px; }`,
})
export class Rendimento {
  protected readonly fa = inject(LojaFarming); private readonly loja = inject(Loja); private readonly m = inject(LojaMapas);
  protected readonly fino = fino; protected readonly quando = quando; protected readonly amostra = DIZ_AMOSTRA;
  protected readonly lados: ['gastos' | 'ganhos', string][] = [['gastos', 'Gastos'], ['ganhos', 'Ganhos']];
  private readonly moedas = signal<EstadoMoedas | null>(null);
  protected readonly item = signal(''); protected readonly raro = signal(false); protected readonly apagar = signal(''); protected readonly lado2 = signal<'gastos' | 'ganhos'>('ganhos');
  protected readonly nomes = computed(() => (this.moedas()?.itens ?? []).map((x) => x.nome).sort());
  protected readonly velha = computed(() => { const m = this.loja.e().mercado; return !m || cotacaoVelha(m, Date.now()); });
  /** só a cotação de agora preenche o valor; antiga, a pessoa digita */
  protected readonly valor = computed(() => { const x = this.velha() ? undefined : this.moedas()?.itens.find((i) => i.nome === this.item()); return x ? String(+x.divine.toPrecision(3)) : ''; });
  protected readonly aberta = computed(() => this.fa.e()?.sessoes.find((s) => s.ate === null) ?? null);
  protected readonly feitas = computed(() => { const e = this.fa.e(); return (e?.sessoes ?? []).filter((s) => s.ate !== null && s.personagem === e!.personagem && s.liga === e!.liga); });
  protected readonly farms = computed(() => porFarm(this.feitas()));
  protected readonly farm = computed(() => this.fa.farms()?.farms.find((f) => f.id === this.loja.aj().farm.id) ?? null);
  constructor() { void this.loja.pede('moedas.estado', null).then((v) => this.moedas.set(v), () => undefined); }
  protected nome(id: string): string { return this.fa.farms()?.farms.find((f) => f.id === id)?.nome ?? id; }
  protected conta(s: Sessao): number { return contaRenda([s]).lucro; }
  /** O registro conta mapas abertos e o tempo dentro deles; terminar é a pessoa quem diz. */
  protected visto(s: Sessao): { n: number; min: number } | null { const l = (this.m.e()?.lista ?? []).filter((x) => x.t >= s.de && !x.dentro); return l.length ? { n: l.length, min: Math.max(1, Math.round(l.reduce((a, x) => a + x.tempo, 0) / 60)) } : null; }
  protected muda(s: Sessao, k: 'mapas' | 'minutos', v: string): void { void this.fa.sessao({ o: 'muda', id: s.id, [k]: Math.round(entre(v, 0, 100_000, s[k])) }); }
  protected escolhe(n: string): void { this.item.set(n); }
  protected async poe(ev: Event, s: Sessao): Promise<void> {
    ev.preventDefault();
    const f = ev.target as HTMLFormElement, d = new FormData(f), nome = String(d.get('nome') ?? '').trim(), qt = Number(d.get('qt')), cada = Number(d.get('cada'));
    if (!nome) return this.loja.diz('Escreva o nome do item.', 'perda');
    if (!(qt > 0) || String(d.get('cada') ?? '') === '' || !(cada >= 0)) return this.loja.diz('Diga quantos são e quanto vale cada um.', 'perda');
    const lado = this.lado2();
    if (await this.fa.sessao({ o: 'poe', id: s.id, lado, item: { nome, qt, cada, ...(lado === 'ganhos' && this.raro() ? { raro: true } : {}) } })) { this.item.set(''); this.raro.set(false); (f.elements.namedItem('nome') as HTMLInputElement).value = ''; (f.elements.namedItem('qt') as HTMLInputElement).value = '1'; (f.elements.namedItem('cada') as HTMLInputElement).value = ''; }
  }
}
