import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { MapaFeito } from '../../../../shared/tipos';
import { NumPipe } from '../core/formato';
import { LojaMapas, relogio } from '../core/mapas';

type Periodo = 'sessao' | 'semana' | 'liga';
const PERIODOS: [Periodo, string][] = [['sessao', 'Desde que abri o jogo'], ['semana', '7 dias'], ['liga', 'Liga toda']];
interface Soma { nome: string; nivel: number; n: number; media: number; melhor: number; pior: number; mortes: number }
/** Só entra na média o mapa que terminou sem morte na última entrada. */
function soma(nome: string, nivel: number, l: MapaFeito[]): Soma {
  const v = l.filter((m) => m.vale && m.tempo > 0).map((m) => m.tempo);
  return { nome, nivel, n: l.length, media: v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0, melhor: v.length ? Math.min(...v) : 0, pior: v.length ? Math.max(...v) : 0, mortes: l.reduce((a, m) => a + m.mortes, 0) };
}
const junta = (l: MapaFeito[], de: (m: MapaFeito) => string): MapaFeito[][] => { const g = new Map<string, MapaFeito[]>(); for (const m of l) { const k = de(m), x = g.get(k); if (x) x.push(m); else g.set(k, [m]); } return [...g.values()]; };

/** Aviso de quando não há o que mostrar, com o botão que resolve. */
@Component({
  selector: 'f-sem-registro', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (m.e(); as e) { @if (!e.ligado) { <div class="faixa alerta"><span>{{ e.texto === 'desligado' ? 'A leitura do registro do jogo está desligada. É dela que saem os mapas, os tempos e os pontos do Atlas.' : e.texto }}</span>@if (e.texto === 'desligado') { <button class="bt" (click)="m.liga()">Ligar a leitura</button> }</div> } } @else { <p class="fraco">Lendo o registro do jogo…</p> }`,
})
export class SemRegistro { protected readonly m = inject(LojaMapas); }

@Component({
  selector: 'f-tempos', changeDetection: ChangeDetectionStrategy.OnPush, imports: [NumPipe, SemRegistro],
  template: `<div class="pag"><div class="topo"><div><h1>Tempo por mapa</h1><p>Hideout, AFK e jogo fechado não contam. Voltar ao mesmo mapa soma no mesmo tempo.</p></div>
      <div class="grupo" role="group" aria-label="Período">@for (p of periodos; track p[0]) { <button [attr.aria-pressed]="periodo() === p[0]" (click)="periodo.set(p[0])">{{ p[1] }}</button> }</div></div>
    <f-sem-registro />
    @if (m.e(); as e) {
      @if (m.aqui(); as a) { <section class="quadro agora"><div><span class="fraco">{{ a.desde == null ? 'Parado em AFK' : 'Neste mapa' }}</span><h2>{{ a.nome }} <span class="chip">Nível {{ a.nivel }}</span></h2></div><strong class="num ouro">{{ r(m.tempo(a)) }}</strong>
        @if (doNivel(a.nivel); as s) { <p class="aux num">Sua média em mapas de nível {{ a.nivel }}: {{ s.media ? r(s.media) : 'ainda sem mapa terminado' }}</p> }</section> }
      <section class="somas">
        <div class="quadro"><span class="fraco">Mapas</span><strong class="num">{{ total().n | num }}</strong></div>
        <div class="quadro"><span class="fraco">Média</span><strong class="num">{{ total().media ? r(total().media) : '-' }}</strong></div>
        <div class="quadro"><span class="fraco">Mais curto</span><strong class="num">{{ total().melhor ? r(total().melhor) : '-' }}</strong></div>
        <div class="quadro"><span class="fraco">Mais longo</span><strong class="num">{{ total().pior ? r(total().pior) : '-' }}</strong></div>
        <div class="quadro"><span class="fraco">Mortes</span><strong class="num" [class.perda]="total().mortes">{{ total().mortes | num }}</strong></div>
      </section>
      @if (escolhidos().length) {
        <div class="duas">
          <div class="esq">
            <section class="quadro"><header><h2>Por nível da área</h2>@if (nivel()) { <button class="bt" (click)="nivel.set(0)">Ver todos</button> }</header>
              <table class="num"><thead><tr><th>Nível</th><th class="n">Mapas</th><th class="barra">Média</th><th class="n">Mortes</th></tr></thead><tbody>@for (s of niveis(); track s.nivel) { <tr class="clica" tabindex="0" [attr.aria-selected]="nivel() === s.nivel" [class.on]="nivel() === s.nivel" (click)="filtra(s.nivel)" (keydown.enter)="filtra(s.nivel)" (keydown.space)="$event.preventDefault(); filtra(s.nivel)"><td><b>{{ s.nivel }}</b></td><td class="n">{{ s.n }}</td><td class="barra"><i><b [style.width.%]="s.media / maior() * 100"></b></i><span>{{ s.media ? r(s.media) : '-' }}</span></td><td class="n" [class.perda]="s.mortes">{{ s.mortes }}</td></tr> }</tbody></table>
              <p class="aux">O registro do jogo mostra o nível da área, não o tier. Sem bônus, o nível é 64 mais o tier: T15 abre no 79. Irradiated e corrupção somam nível, então um T15 irradiado aparece como 80.</p></section>
            <section class="quadro"><header><h2>Por mapa</h2><span class="aux">{{ nivel() ? 'nível ' + nivel() : 'todos os níveis' }}</span></header>
              <div class="rolagem baixo"><table class="num zebra"><thead><tr><th>Mapa</th><th class="n">Vezes</th><th class="n">Média</th><th class="n">Melhor</th></tr></thead><tbody>@for (s of nomes(); track s.nome) { <tr><td>{{ s.nome }}</td><td class="n">{{ s.n }}</td><td class="n">{{ s.media ? r(s.media) : '-' }}</td><td class="n ganho">{{ s.melhor ? r(s.melhor) : '-' }}</td></tr> }</tbody></table></div></section>
          </div>
          <section class="quadro"><header><h2>Mapas feitos</h2><span class="aux num">{{ vista().length }}{{ vista().length > 300 ? ', os 300 mais novos' : '' }}</span></header>
            <div class="rolagem"><table class="num zebra"><thead><tr><th>Quando</th><th>Mapa</th><th>Nível</th><th class="n">Entradas</th><th class="n">Mortes</th><th class="n">Tempo</th></tr></thead>
              <tbody>@for (x of vista().slice(0, 300); track x.t) { <tr [class.fora]="!x.vale"><td class="fraco">{{ quando(x.t) }}</td><td>{{ x.nome }}@if (x.dentro) { <span class="chip">agora</span> } @else if (x.morreu) { <span class="aux"> fora da média</span> }</td><td>{{ x.nivel }}</td><td class="n">{{ x.vezes }}</td><td class="n" [class.perda]="x.mortes">{{ x.mortes }}</td><td class="n"><b>{{ r(m.tempo(x)) }}</b></td></tr> }</tbody></table></div>
            <p class="aux">O registro não diz se o mapa foi terminado. O que você deixou depois de morrer aparece na lista, mas fica fora da média.</p></section>
        </div>
      } @else if (e.ligado) { <p class="fraco">Nenhum mapa neste período.</p> }
    }</div>`,
  styles: `.agora { display: flex; flex-wrap: wrap; gap: 4px 20px; align-items: center; border-color: var(--ouro-escuro); > div { margin-right: auto; } > strong { font-size: 30px; line-height: 1; } p { width: 100%; } }
    .somas { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 12px; .quadro { display: grid; gap: 2px; } strong { font-size: 22px; color: var(--titulo); &.ganho { color: var(--ganho); } &.perda { color: var(--perda); } } }
    .duas { display: grid; gap: 12px; align-items: start; grid-template-columns: minmax(0, 1fr); } @media (min-width: 1120px) { .duas { grid-template-columns: minmax(0, 420px) minmax(0, 1fr); } } .esq { display: grid; gap: 12px; }
    .clica { cursor: pointer; &:hover { background: var(--passa); } &.on { background: var(--marcado); } } .barra { width: 50%; span { display: inline-block; width: 52px; text-align: right; } i { display: inline-block; width: calc(100% - 58px); height: 6px; border-radius: 3px; background: var(--campo); overflow: hidden; vertical-align: middle; } i b { display: block; height: 100%; background: var(--ouro); } }
    .rolagem { max-height: 620px; overflow: auto; } .baixo { max-height: 330px; } .fora td { color: var(--fraco); }`,
})
export class Tempos {
  protected readonly m = inject(LojaMapas);
  protected readonly periodos = PERIODOS;
  protected readonly periodo = signal<Periodo>('liga');
  protected readonly nivel = signal(0);
  protected readonly r = relogio;
  protected readonly escolhidos = computed(() => {
    const e = this.m.e(), p = this.periodo(), de = p === 'sessao' ? (e?.abriu ?? 0) : p === 'semana' ? Date.now() / 1000 - 7 * 86400 : 0;
    return (e?.lista ?? []).filter((m) => m.t >= de || m.dentro).reverse();
  });
  protected readonly vista = computed(() => this.escolhidos().filter((m) => !this.nivel() || m.nivel === this.nivel()));
  protected readonly total = computed(() => soma('', 0, this.vista()));
  protected readonly niveis = computed(() => junta(this.escolhidos(), (m) => String(m.nivel)).map((l) => soma('', l[0].nivel, l)).sort((a, b) => b.nivel - a.nivel));
  protected readonly maior = computed(() => Math.max(1, ...this.niveis().map((s) => s.media)));
  protected readonly nomes = computed(() => junta(this.vista(), (m) => m.nome).map((l) => soma(l[0].nome, 0, l)).sort((a, b) => b.n - a.n || a.media - b.media));
  protected doNivel(n: number): Soma { return soma('', n, (this.m.e()?.lista ?? []).filter((m) => m.nivel === n)); }
  protected filtra(n: number): void { this.nivel.update((v) => (v === n ? 0 : n)); }
  protected quando(t: number): string { return new Date(t * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
}
