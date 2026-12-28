import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { rotulo } from '../../../../shared/constantes';
import { nomeObjetivo, pontos } from '../../../../shared/objetivos';
import type { Comparacao, Medidas, RunaPeca, Runas } from '../../../../shared/tipos';
import { PctPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte } from '../shared/arte';
import { Resultado } from '../shared/comparacao';
import { EscolheObjetivo, Modo } from '../shared/objetivo';
import { Falta, Incompleta } from '../shared/pecas';

const VAZIO = 'None', TIPO: Record<string, string> = { Rune: 'Runa', SoulCore: 'Soul Core', Idol: 'Idol', AbyssalEye: 'Abyssal Eye', CongealedMist: 'Congealed Mist' };
const dobra = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Troca as runas de uma peça em uso só para ver a conta. A build muda apenas em "Usar na build". */
@Component({
  selector: 'f-tela-runas', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, EscolheObjetivo, Falta, Incompleta, Modo, PctPipe, Resultado],
  template: `<div class="pag"><div class="topo"><div><h1>Runas</h1><p>Troque as runas da peça que você usa e veja como a build ficaria.</p></div><f-modo /></div><f-incompleta />
    @if (loja.e().perfil) {
      @if (r(); as r) {
        <div class="tudo">
            <section class="quadro ent peca"><header><h2>Peça</h2></header>
              @if (r.lugares.length) { <select aria-label="Peça" (change)="abre($any($event.target).value)">@for (s of r.lugares; track s) { <option [value]="s" [selected]="s === r.slot">{{ rotulo(s) }}: {{ nome(s) }}</option> }</select> }
              @if (r.teto) {
                <div class="soquetes" role="radiogroup" aria-label="Encaixes">@for (x of r.runas; track $index) { <button role="radio" [attr.aria-checked]="$index === i()" (click)="i.set($index)"><f-arte class="caixinha" [peca]="x === vazio ? null : { nome: x }" [t]="40" /><span><small>Encaixe {{ $index + 1 }}@if (r.atuais[$index] !== x) { <b class="ouro"> trocado</b> }</small><b>{{ nomeRuna(x) }}</b></span></button> } @empty { <p class="fraco">Esta peça está sem encaixes. Adicione um para testar.</p> }</div>
                <div class="fila"><button class="bt" [disabled]="r.runas.length >= r.teto" (click)="poe([...r.runas, vazio], r.runas.length)">Adicionar encaixe</button><button class="bt" [disabled]="!r.runas.length" (click)="poe(r.runas.slice(0, -1))">Tirar o último</button><button class="bt" [disabled]="!r.comp" (click)="volta()">Voltar às minhas</button></div>
                @if (r.semNome.length) { <p class="alerta aux">Não deu para saber qual runa está na peça. Ela tem: {{ r.semNome.join('; ') }}. Ao trocar, essas linhas saem.</p> }
                @for (x of demais(); track x) { <p class="perda aux">{{ x }} No jogo esta combinação não vale.</p> }
                @for (x of presas(); track x) { <p class="alerta aux">{{ nomeRuna(x) }} fica presa na peça: no jogo, não dá para trocar.</p> }
                @if (r.runas.length > r.atuais.length) { <p class="aux">A sua peça tem {{ r.atuais.length }} {{ r.atuais.length === 1 ? 'encaixe' : 'encaixes' }}. Este teste usa {{ r.runas.length }}.</p> }
                @if (r.corrompido) { <p class="alerta aux">Peça corrompida: no jogo, nem toda runa entra nela. As que não entram estão marcadas na lista.</p> }
              }
              <f-objetivo />
            </section>
          <div class="res">
            @if (r.comp; as c) { <f-resultado [comp]="c" [saldo]="true" (usar)="usa(c)" (guardar)="loja.tenta('historico.guarda', { raw: c.raw, slot: $event }, '', guardou)" /> }
            @if (!r.teto) { <section class="quadro"><p class="fraco">{{ r.lugares.length ? 'Esta peça não aceita runas.' : 'Nenhuma peça da sua build aceita runas.' }}</p></section> }
            @else if (!r.comp) { <section class="quadro"><div class="vazio"><p>Escolha um encaixe e uma runa da lista. Aqui aparece a sua peça ao lado da nova, com o dano e as defesas antes e depois.</p><p>É só um teste: a build muda apenas se você clicar em Usar na build.</p></div></section> }
          </div>
            @if (r.teto && r.runas.length) {
              <section class="quadro lista"><header><h2>O que cabe no encaixe {{ i() + 1 }}</h2><button class="bt" [disabled]="r.runas[i()] === vazio" (click)="escolhe(vazio)">Deixar vazio</button></header>
                <input class="busca" placeholder="Procurar runa ou atributo" aria-label="Procurar runa ou atributo" [value]="busca()" (input)="busca.set($any($event.target).value)">
                <p class="aux">@if (medindo()) { Medindo cada runa na sua build. } @else { Ganho contra o encaixe vazio, no objetivo {{ objetivo() }}. As que você já tem no limite ficam no fim. }</p>
                <div class="rolagem">@for (x of vistas(); track x.r.nome) { <button class="runa" [attr.aria-pressed]="x.r.nome === r.runas[i()]" (click)="escolhe(x.r.nome)"><f-arte class="caixinha" [peca]="{ nome: x.r.nome }" [t]="36" /><span><b>{{ x.r.pt }}</b>@for (l of x.linhas; track $index) { <small>@if (l.laco) { Bonded: }{{ l.pt }}</small> }
                    <small class="fraco">{{ diz(x.r) }}</small>@if (x.ja) { <small class="perda">{{ x.ja }}</small> }</span>
                    <span class="ganhos num">@if (x.v; as v) { <b [class]="tom(x.g)">{{ x.g | pct }}</b><small class="fraco">DPS {{ v.dps ?? 0 | pct }}</small><small class="fraco">EHP {{ v.ehp ?? 0 | pct }}</small> } @else if (!medindo()) { <small class="fraco">sem conta</small> }</span></button> } @empty { <p class="fraco">{{ busca() ? 'Nenhuma runa com esse nome ou atributo.' : 'Nenhuma runa muda a conta nesta peça.' }}</p> }
                @if (escondidas(); as n) { <button class="bt" (click)="todas.set(true)">Mostrar também as {{ n }} que não mudam a conta</button> }</div>
              </section>
            }
        </div>
      } @else { <section class="quadro"><p class="fraco">{{ falha() || 'Lendo as suas peças.' }}</p></section> }
    } @else { <f-falta /> }</div>`,
  styles: `:host { container-type: inline-size; } .tudo { display: grid; gap: 12px; align-items: start; grid-template-columns: minmax(0, 1fr); > * { min-width: 0; } } .ent { display: grid; gap: 10px; > header { margin-bottom: 0; } select { width: 100%; } }
    @container (min-width: 820px) { .tudo { grid-template: 'peca res' auto 'lista res' 1fr / minmax(0, 390px) minmax(0, 1fr); } .peca { grid-area: peca; } .lista { grid-area: lista; } .res { grid-area: res; } } @container (min-width: 1200px) { .tudo { grid-template-columns: minmax(0, 470px) minmax(0, 1fr); } }
    .soquetes { display: grid; gap: 6px; button { display: flex; align-items: center; gap: 10px; padding: 5px 10px 5px 5px; border: 1px solid var(--linha); border-radius: var(--raio); background: var(--campo); text-align: left; min-width: 0; &:hover { background: var(--passa); } &[aria-checked='true'] { background: var(--marcado); border-color: var(--borda-ouro); } span { display: grid; min-width: 0; line-height: 1.3; } small { color: var(--fraco); font-size: 12px; } } }
    .busca { width: 100%; margin-bottom: 6px; } .rolagem { max-height: 620px; overflow: auto; margin-top: 6px; }
    .runa { display: flex; gap: 10px; align-items: flex-start; width: 100%; padding: 7px 8px; border: 0; border-top: 1px solid var(--linha); background: none; text-align: left; &:hover { background: var(--passa); } &[aria-pressed='true'] { background: var(--marcado); } span { display: grid; min-width: 0; } > span:not(.ganhos) { flex: 1; } small { font-size: 13px; color: var(--runa); &.fraco { color: var(--fraco); font-size: 12px; } &.perda { color: var(--perda); font-size: 12px; } } }
    .ganhos { flex: none; text-align: right; } .runa + .bt { margin-top: 10px; }`,
})
export class TelaRunas {
  protected readonly loja = inject(Loja);
  readonly slot = input('', { transform: (s: string | undefined) => s ?? '' });
  protected readonly rotulo = rotulo; protected readonly tom = tom; protected readonly vazio = VAZIO;
  protected readonly r = signal<Runas | null>(null);
  protected readonly i = signal(0);
  protected readonly busca = signal(''); protected readonly todas = signal(false); protected readonly falha = signal('');
  protected readonly objetivo = computed(() => nomeObjetivo(this.loja.objetivo()));
  /** O que muda a conta por fora: outra build, outra habilidade, outro inimigo, outra peça. */
  private readonly build = computed(() => { const e = this.loja.e(), c = this.loja.conta(); return e.calculando || !e.perfil ? '' : JSON.stringify([e.perfil.id, e.perfil.objetivo, e.resumo?.usar, e.perfil.cenario, c?.dps, c?.ficha, e.ajustes.itensEm, e.minha?.pecas.map((p) => p.linhas)]); });
  private readonly medidas = signal<{ de: string; m: Map<string, Medidas> } | null>(null);
  /** a medida vale para este encaixe, com os outros como estão */
  private readonly deQuem = computed(() => { const r = this.r(); return r?.runas.length ? JSON.stringify([this.build(), r.slot, r.runas.map((x, k) => (k === this.i() ? '' : x)), this.i()]) : ''; });
  protected readonly medindo = computed(() => !!this.deQuem() && this.medidas()?.de !== this.deQuem());
  private readonly lista = computed(() => {
    const m = this.medindo() ? null : this.medidas()?.m, o = this.loja.objetivo(), q = dobra(this.busca().trim());
    return (this.r()?.l ?? []).map((r) => ({ r, linhas: this.valem(r) })).filter(({ r, linhas }) => !q || dobra([r.nome, r.pt, ...linhas.flatMap((l) => [l.t, l.pt])].join(' ')).includes(q))
      .map(({ r, linhas }) => { const v = m?.get(r.nome) ?? null; return { r, linhas, v, g: v ? pontos(v, o) : 0, ja: this.repete(r, this.i()) }; }).sort((a, b) => Number(!!a.ja) - Number(!!b.ja) || Number(!!b.v) - Number(!!a.v) || b.g - a.g || (b.v?.dps ?? 0) - (a.v?.dps ?? 0) || (b.v?.ehp ?? 0) - (a.v?.ehp ?? 0));
  });
  /** Sem busca, ficam de fora as que não mudam número nenhum; a que está no encaixe aparece sempre. */
  protected readonly vistas = computed(() => { const l = this.lista(), em = this.r()?.runas[this.i()]; return this.medindo() || this.todas() || this.busca().trim() ? l : l.filter((x) => (x.v && Object.keys(x.v).length) || x.r.nome === em); });
  protected readonly escondidas = computed(() => this.lista().length - this.vistas().length);
  protected readonly demais = computed(() => { const r = this.r(); return r ? [...new Set(r.runas.flatMap((x, k) => { const y = r.l.find((z) => z.nome === x), d = y ? this.repete(y, k) : ''; return d ? [`${y!.pt}: ${d}`] : []; }))] : []; });
  protected readonly presas = computed(() => { const r = this.r(); return r ? r.atuais.filter((x, k) => x !== r.runas[k] && r.l.find((y) => y.nome === x)?.presa) : []; });
  protected readonly guardou = (): string => 'Guardado no histórico.';
  private pedida = 0;
  private antes = '';
  constructor() {
    // a build mudou: refaz com as runas escolhidas, se a peça ainda é a mesma
    effect(() => { const b = this.build(), s = this.slot(); if (b) untracked(() => { const r = this.r(), k = JSON.parse(b)[0] + s; const outra = k !== this.antes; this.antes = k; void this.pede(outra ? s : (r?.slot ?? s), outra || !r?.comp ? null : r.runas); }); });
    effect(() => { const de = this.deQuem(); if (de) untracked(() => void this.mede(de)); });
  }
  protected nome(s: string): string { const p = this.loja.resumo()?.pecas[s]; return p?.nomePt || p?.basePt || ''; }
  protected nomeRuna(n: string): string { return n === VAZIO ? 'Vazio' : (this.r()?.l.find((x) => x.nome === n)?.pt ?? n); }
  protected diz(x: RunaPeca): string {
    return [TIPO[x.tipo] ?? x.tipo, x.nivel > 1 ? `nível ${x.nivel}` : '', x.limite ? `no máximo ${x.limite} no personagem` : '', x.presa ? 'fica presa na peça' : '', this.r()?.corrompido && !x.naCorrompida ? 'não entra em peça corrompida' : ''].filter(Boolean).join(', ');
  }
  /** As linhas que contam nesta build. As Bonded só valem com a passiva delas ou, num Idol, com outro Idol da peça que as libera. */
  private valem(x: RunaPeca): RunaPeca['linhas'] {
    const r = this.r()!, solta = r.bonded || (x.tipo === 'Idol' && !x.libera && r.runas.some((n, k) => k !== this.i() && r.l.find((y) => y.nome === n)?.libera));
    return solta ? x.linhas : x.linhas.filter((l) => !l.laco);
  }
  /** Por que esta runa não vale no encaixe `i`: o personagem já tem o máximo do tipo dela, nesta peça ou em outra. */
  private repete(x: RunaPeca, i: number): string {
    const r = this.r()!;
    if (!x.limite || !x.familia) return '';
    const l = [...r.runas.flatMap((n, k) => { const y = k === i ? null : r.l.find((z) => z.nome === n); return y && y.familia === x.familia ? [`${y.pt}, no encaixe ${k + 1}`] : []; }), ...r.fora.flatMap((f) => (f.familia === x.familia ? [`${f.nome}, em ${rotulo(f.slot).toLowerCase()}`] : []))];
    return l.length >= x.limite ? `você já tem ${l.join(' e ')}, e só pode ter ${x.limite} deste tipo.` : '';
  }
  protected abre(s: string): void { this.i.set(0); void this.pede(s, null); }
  protected volta(): void { const r = this.r()!; this.i.update((i) => Math.min(i, Math.max(0, r.atuais.length - 1))); void this.pede(r.slot, null); }
  protected escolhe(n: string): void { const r = this.r()!; void this.poe(r.runas.map((x, k) => (k === this.i() ? n : x))); }
  protected poe(l: string[], i = Math.min(this.i(), Math.max(0, l.length - 1))): Promise<void> { this.i.set(i); return this.pede(this.r()!.slot, l); }
  protected usa(c: Comparacao): void { void this.loja.tenta('build.veste', { slot: this.r()!.slot, raw: c.raw }, '', () => 'As runas entraram na build. Dá para desfazer em Builds salvas.'); }
  private async pede(slot: string, runas: string[] | null): Promise<void> {
    const vez = ++this.pedida, r = await this.loja.tenta('runas.ve', { slot, runas });
    if (vez !== this.pedida) return;
    if (r) this.r.set(r); else if (!this.r()) this.falha.set('Não deu para ler as runas desta build.');
  }
  private async mede(de: string): Promise<void> {
    if (this.medidas()?.de === de) return;
    const r = this.r()!, l = await this.loja.tenta('runas.mede', { slot: r.slot, runas: r.runas, i: this.i() });
    if (de === this.deQuem()) this.medidas.set({ de, m: new Map((l ?? []).map((x) => [x.nome, x.v])) });
  }
}
