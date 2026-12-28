// Troca os suportes de uma habilidade só para ver a conta. Fica dentro de Habilidades.
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { nomeObjetivo, pontos } from '../../../../shared/objetivos';
import type { Gema, Medidas, SuporteCabe, Suportes } from '../../../../shared/tipos';
import { num, PctPipe, pct, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte } from '../shared/arte';
import { ComDica } from '../shared/dica';
import { EscolheObjetivo } from '../shared/objetivo';
import { Saldo, SeloTela } from '../shared/pecas';

const dobra = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Encaixe sem suporte. */
const VAZIO = '';
@Component({
  selector: 'f-testa-suportes', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, ComDica, EscolheObjetivo, PctPipe, Saldo, SeloTela],
  template: `
    @if (r(); as r) {
      <div class="tudo">
        <section class="quadro ent hab"><header><h2>Habilidade</h2></header>
          <select aria-label="Habilidade" (change)="abre($any($event.target).value)">@for (s of skills(); track s.id) { <option [value]="s.id" [selected]="s.id === r.alvo">{{ nomeSkill(s.id) }}{{ s.fonte ? ' (vem de peça ou passiva)' : '' }}</option> }</select>
          <div class="soquetes" role="radiogroup" aria-label="Suportes">@for (x of em(); track $index) { <button role="radio" [attr.aria-checked]="$index === i()" (click)="i.set($index)">@if (x) { <f-arte [gema]="{ nome: x, suporte: true }" [t]="36" /> } @else { <span class="buraco"></span> }<span><small>Suporte {{ $index + 1 }}@if (x && !r.atuais.includes(x)) { <b class="ouro"> trocado</b> }</small><b>{{ x ? nome(x) : 'Vazio' }}</b></span></button> }</div>
          <div class="fila"><button class="bt" [disabled]="em().length >= r.teto" (click)="em.set([...em(), vazio]); i.set(em().length - 1)">Adicionar encaixe</button><button class="bt" [disabled]="!mudou()" (click)="volta()">Voltar aos meus</button></div>
          @if (cheios().length > r.atuais.length) { <p class="aux">Hoje ela {{ r.atuais.length ? 'tem ' + r.atuais.length : 'não tem' }} {{ r.atuais.length > 1 ? 'suportes' : 'suporte' }}, e este teste usa {{ cheios().length }}. Confira no jogo se há encaixe para isso.</p> }
          @for (x of conflitos(); track x) { <p class="perda aux">{{ x }} No jogo esta combinação não vale.</p> }
          @if (r.semEfeito.length) { <p class="alerta aux">Sem efeito nesta habilidade: {{ nomes(r.semEfeito) }}.</p> }
          @if (outroDano().length > 1) { <label class="rot">Mostrar o dano de<select (change)="deQuemE.set($any($event.target).value); pede()">@for (s of outroDano(); track s.id) { <option [value]="s.id" [selected]="s.id === r.de">{{ nomeSkill(s.id) }}{{ s.id === principal() ? ' (principal)' : '' }}</option> }</select></label> }
          @if (r.de !== r.alvo && r.de) { <p class="aux">Os números são de {{ nomeSkill(r.de) }}, com os suportes trocados em {{ nomeSkill(r.alvo) }}.</p> }
          <f-objetivo />
        </section>
        <div class="res">
          @if (r.troca; as t) {
            @let v = t.veredito;
            <section class="quadro sal"><header><h2>Com esta troca</h2><button class="bt prim" [disabled]="!!conflitos().length || !!loja.e().calculando" (click)="usa()">Usar na build</button></header>
              <div class="topo2"><f-selo [selo]="v.selo" [nome]="v.nome" /><div class="pct"><strong class="num" [class]="tom(v.pontos)">{{ v.pontos | pct }}</strong><span class="aux">{{ objetivo() }}</span></div></div>
              <p class="aux">@if (sai().length) { Sai {{ nomes(sai()) }}. }@if (entra().length) { Entra {{ nomes(entra()) }}. }</p>
              @for (q of v.quebra; track q) { <p class="perda">{{ q }}</p> } @for (q of v.alertas; track q) { <p class="alerta">{{ q }}</p> }
              <f-saldo [antes]="t.antes" [depois]="t.novo" />
              @if (outras().length) { <div><h3>Outras habilidades</h3>@for (o of outras(); track o.id) { <div class="linha"><span>{{ o.nome }}<small class="num">de {{ o.a }} para {{ o.d }}</small></span><b class="num" [class]="tom(o.v)">{{ o.dif }}</b></div> }</div> }
            </section>
          } @else { <section class="quadro"><div class="vazio"><p>Escolha um encaixe e um suporte da lista. Aqui aparece o que você ganha e o que perde com a troca.</p><p>É só um teste: a build muda apenas se você clicar em Usar na build.</p></div></section> }
        </div>
        @if (em().length) {
          <section class="quadro lista"><header><h2>Suportes para o encaixe {{ i() + 1 }}</h2><button class="bt" [disabled]="!em()[i()]" (click)="escolhe(vazio)">Deixar vazio</button></header>
            <input class="busca" placeholder="Procurar suporte" aria-label="Procurar suporte" [value]="busca()" (input)="busca.set($any($event.target).value)">
            <p class="aux">@if (medindo()) { Medindo cada suporte na sua build. } @else { Ganho contra o encaixe vazio, no objetivo {{ objetivo() }}. Os que não podem ficar juntos vão para o fim. }</p>
            <div class="rolagem">@for (x of vistas(); track x.s.nome) { <button class="linhaS" [attr.aria-pressed]="x.s.nome === em()[i()]" [fDica]="{ gema: comoGema(x.s) }" (click)="escolhe(x.s.nome)"><f-arte [gema]="{ nome: x.s.nome, suporte: true }" [t]="34" /><span><b [class]="'c-' + x.s.cor">{{ x.s.pt }}</b>@if (x.s.linhagem) { <small class="fraco">Linhagem: só um no personagem</small> }@if (x.ja) { <small class="perda">{{ x.ja }}</small> }</span>
                <span class="ganhos num">@if (x.v; as v) { <b [class]="tom(x.g)">{{ x.g | pct }}</b><small class="fraco">DPS {{ v.dps ?? 0 | pct }}</small> } @else if (!medindo()) { <small class="fraco">sem conta</small> }</span></button> } @empty { <p class="fraco">{{ busca() ? 'Nenhum suporte com esse nome.' : 'Nenhum suporte muda a conta neste encaixe.' }}</p> }
              @if (escondidas(); as n) { <button class="bt" (click)="todas.set(true)">Mostrar também os {{ n }} que não mudam a conta</button> }</div>
          </section>
        }
      </div>
    } @else { <section class="quadro"><p class="fraco">{{ falha() || (skills().length ? 'Lendo os suportes desta habilidade.' : 'Nenhuma habilidade desta build entrou na conta ainda.') }}</p></section> }`,
  styles: `:host { display: block; container-type: inline-size; } .tudo { display: grid; gap: 12px; align-items: start; grid-template-columns: minmax(0, 1fr); > * { min-width: 0; } } .ent { display: grid; gap: 10px; > header { margin-bottom: 0; } select { width: 100%; } }
    @container (min-width: 820px) { .tudo { grid-template: 'hab res' auto 'lista res' 1fr / minmax(0, 390px) minmax(0, 1fr); } .hab { grid-area: hab; } .lista { grid-area: lista; } .res { grid-area: res; } } @container (min-width: 1200px) { .tudo { grid-template-columns: minmax(0, 470px) minmax(0, 1fr); } }
    .soquetes { display: grid; gap: 6px; button { display: flex; align-items: center; gap: 10px; padding: 5px 10px 5px 5px; border: 1px solid var(--linha); border-radius: var(--raio); background: var(--campo); text-align: left; min-width: 0; &:hover { background: var(--passa); } &[aria-checked='true'] { background: var(--marcado); border-color: var(--borda-ouro); } > span:last-child { display: grid; min-width: 0; line-height: 1.3; } small { color: var(--fraco); font-size: 12px; } } }
    .buraco { width: 36px; height: 36px; flex: none; border: 1px dashed var(--linha); border-radius: 50%; } .sal { display: grid; gap: 10px; > header { margin-bottom: 0; } } .topo2 { display: flex; align-items: center; justify-content: space-between; } .pct { text-align: right; strong { font-size: 20px; line-height: 1.1; display: block; } }
    .linha { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 4px 0; border-top: 1px solid var(--linha); small { display: block; color: var(--fraco); font-size: 12px; } b { flex: none; } }
    .busca { width: 100%; margin-bottom: 6px; } .rolagem { max-height: 620px; overflow: auto; margin-top: 6px; }
    .linhaS { display: flex; gap: 10px; align-items: center; width: 100%; padding: 6px 8px; border: 0; border-top: 1px solid var(--linha); background: none; text-align: left; &:hover { background: var(--passa); } &[aria-pressed='true'] { background: var(--marcado); } span { display: grid; min-width: 0; } > span:not(.ganhos) { flex: 1; } small { font-size: 12px; &.fraco { color: var(--fraco); } } }
    .ganhos { flex: none; text-align: right; } .linhaS + .bt { margin-top: 10px; }`,
})
export class TestaSuportes {
  protected readonly loja = inject(Loja);
  /** a habilidade que abre, "Nome#1"; vazio, a principal */
  readonly skill = input('');
  protected readonly tom = tom; protected readonly vazio = VAZIO;
  protected readonly r = signal<Suportes | null>(null);
  /** encaixe por encaixe, com os vazios no lugar */
  protected readonly em = signal<string[]>([]);
  protected readonly i = signal(0);
  protected readonly busca = signal(''); protected readonly todas = signal(false); protected readonly falha = signal('');
  /** de quem mostrar o dano; vazio, a Forja escolhe */
  protected readonly deQuemE = signal('');
  private readonly alvo = linkedSignal(() => this.skill());
  protected readonly objetivo = computed(() => nomeObjetivo(this.loja.objetivo()));
  /** No personagem montado aqui, a habilidade que as duas armas concedem é uma só: os suportes valem para as duas. */
  protected readonly skills = computed(() => { const jogo = !!this.loja.e().perfil?.jogo; return (this.loja.resumo()?.skills ?? []).filter((s, i, l) => s.gema && !(jogo && s.fonte && l.findIndex((x) => x.gema === s.gema && x.fonte) < i)); });
  protected readonly principal = computed(() => this.loja.resumo()?.usar ?? '');
  /** a habilidade testada e a principal, quando as duas causam dano */
  protected readonly outroDano = computed(() => { const r = this.r(); return r ? this.skills().filter((s) => s.dps > 0 && (s.id === r.alvo || s.id === this.principal())) : []; });
  protected readonly cheios = computed(() => this.em().filter(Boolean));
  private readonly build = computed(() => { const e = this.loja.e(), c = this.loja.conta(); return e.calculando || !e.perfil || !e.resumo ? '' : JSON.stringify([e.perfil.id, e.resumo.usar, e.perfil.objetivo, e.perfil.cenario, c?.dps, c?.ficha, e.ajustes.itensEm, e.resumo.skills.map((s) => [s.id, s.suportes])]); });
  private readonly medidas = signal<{ de: string; m: Map<string, Medidas> } | null>(null);
  /** a medida vale para este encaixe, com os outros como estão */
  private readonly deQuem = computed(() => { const r = this.r(); return r && this.build() && this.em().length ? JSON.stringify([this.build(), r.alvo, r.de, this.em().filter((x, k) => x && k !== this.i())]) : ''; });
  protected readonly medindo = computed(() => !!this.deQuem() && this.medidas()?.de !== this.deQuem());
  private readonly lista = computed(() => {
    const m = this.medindo() ? null : this.medidas()?.m, o = this.loja.objetivo(), q = dobra(this.busca().trim()), outros = new Set(this.em().filter((_, k) => k !== this.i()));
    return (this.r()?.l ?? []).filter((s) => !outros.has(s.nome) && (!q || dobra(`${s.nome} ${s.pt}`).includes(q)))
      .map((s) => { const v = m?.get(s.nome) ?? null; return { s, v, g: v ? pontos(v, o) : 0, ja: this.barra(s, this.i()) }; })
      .sort((a, b) => Number(!!a.ja) - Number(!!b.ja) || Number(!!b.v) - Number(!!a.v) || b.g - a.g || (b.v?.dps ?? 0) - (a.v?.dps ?? 0) || a.s.pt.localeCompare(b.s.pt));
  });
  protected readonly vistas = computed(() => { const l = this.lista(), x = this.em()[this.i()]; return this.medindo() || this.todas() || this.busca().trim() ? l : l.filter((y) => (y.v && Object.keys(y.v).length) || y.s.nome === x); });
  protected readonly escondidas = computed(() => this.lista().length - this.vistas().length);
  protected readonly conflitos = computed(() => [...new Set(this.em().flatMap((x, k) => { const s = this.cabe(x), d = s ? this.barra(s, k) : ''; return d ? [`${s!.pt}: ${d}`] : []; }))]);
  protected readonly mudou = computed(() => { const a = this.r()?.atuais ?? []; return this.em().length !== Math.max(1, a.length) || this.em().some((x) => x && !a.includes(x)) || this.cheios().length !== a.length; });
  protected readonly sai = computed(() => { const r = this.r(); return r ? r.atuais.filter((x) => !r.suportes.includes(x)) : []; });
  protected readonly entra = computed(() => { const r = this.r(); return r ? r.suportes.filter((x) => !r.atuais.includes(x)) : []; });
  /** As outras habilidades de dano que a troca também muda. */
  protected readonly outras = computed(() => {
    const t = this.r()?.troca;
    return Object.entries(t?.antes.outras ?? {}).map(([id, a]) => { const d = t!.novo.outras?.[id] ?? 0; return { id, nome: this.nomeSkill(id), a: num(a), d: num(d), v: d - a, dif: a ? pct((d / a - 1) * 100) : '' }; }).filter((x) => x.a !== x.d);
  });
  private pedida = 0;
  private antes = '';
  constructor() {
    // a build mudou: refaz com os suportes escolhidos, se a habilidade ainda é a mesma
    effect(() => { const b = this.build(), a = this.alvo(); if (b) untracked(() => { const k = JSON.parse(b)[0] + a, outra = k !== this.antes; this.antes = k; if (outra) this.deQuemE.set(''); void this.pede(outra || !this.r()?.troca); }); });
    effect(() => { const de = this.deQuem(); if (de) untracked(() => void this.mede(de)); });
  }
  private cabe(n: string): SuporteCabe | undefined { return this.r()?.l.find((x) => x.nome === n); }
  protected nome(n: string): string { return this.cabe(n)?.pt ?? this.skills().flatMap((s) => { const k = s.suportes.indexOf(n); return k < 0 ? [] : [s.suportesPt?.[k] ?? n]; })[0] ?? n; }
  protected nomes(l: string[]): string { return l.map((x) => this.nome(x)).join(', '); }
  protected nomeSkill(id: string): string { const s = this.skills().find((x) => x.id === id); return s ? this.nomeGema(s.gema) || s.pt || s.nome : id.replace(/#\d+$/, ''); }
  /** O nome da aba Habilidades: o da gema, que às vezes não é o da habilidade que ela dá. */
  private nomeGema(en: string): string { return this.loja.e().minha?.grupos.flatMap((g) => g.gemas).find((x) => x.nome === en)?.pt ?? ''; }
  protected comoGema(s: SuporteCabe): Gema { return { nome: s.nome, pt: s.pt, suporte: true, nivel: null, qualidade: 0, cor: s.cor, familia: s.nome, grau: 0, ligada: true }; }
  /** Por que este suporte não vale no encaixe `i`: outro da mesma família ao lado, ou o de linhagem já em uso. */
  private barra(s: SuporteCabe, i: number): string {
    const r = this.r()!, irmao = this.em().find((x, k) => k !== i && x && x !== s.nome && this.cabe(x)?.familias.some((f) => s.familias.includes(f)));
    if (irmao) return `é da mesma família de ${this.nome(irmao)}, e só um dos dois vale.`;
    const la = s.linhagem ? r.fora.filter((f) => f.nome === s.nome) : [];
    return la.length >= r.limite && la.length ? `você já usa em ${la.map((f) => this.nomeGema(f.onde) || f.onde).join(' e ')}.` : '';
  }
  protected abre(id: string): void { this.i.set(0); this.r.set(null); this.alvo.set(id); }
  protected volta(): void { this.i.set(0); void this.pede(true); }
  protected escolhe(n: string): void { this.em.set(this.em().map((x, k) => (k === this.i() ? n : x))); void this.pede(); }
  protected async usa(): Promise<void> { const r = this.r()!; if ((await this.loja.tenta('suportes.usa', { alvo: r.alvo, suportes: this.cheios() }, '', () => 'Os suportes entraram na build. Dá para desfazer em Builds salvas.')) !== null) this.antes = ''; }
  /** `meus`: volta aos suportes da build. */
  protected async pede(meus = false): Promise<void> {
    const l = this.skills(), alvo = l.find((s) => s.id === this.alvo())?.id ?? l.find((s) => s.id === this.principal())?.id ?? l[0]?.id;
    if (!alvo) return;
    const vez = ++this.pedida, r = await this.loja.tenta('suportes.ve', { alvo, suportes: meus ? null : this.cheios(), de: this.deQuemE() });
    if (vez !== this.pedida) return;
    if (!r) { if (!this.r()) this.falha.set('Não deu para ler os suportes desta habilidade.'); return; }
    this.r.set(r);
    if (meus) { this.em.set(r.atuais.length ? r.atuais : [VAZIO]); this.i.update((i) => Math.min(i, Math.max(0, r.atuais.length - 1))); }
  }
  private async mede(de: string): Promise<void> {
    if (this.medidas()?.de === de) return;
    const r = this.r()!, i = this.i(), x = this.em()[i], antes = this.em().slice(0, i).filter(Boolean).length;
    const l = await this.loja.tenta('suportes.mede', { alvo: r.alvo, suportes: this.cheios(), i: x ? antes : this.cheios().length, de: r.de });
    if (de === this.deQuem()) this.medidas.set({ de, m: new Map((l ?? []).map((y) => [y.nome, y.v])) });
  }
}
